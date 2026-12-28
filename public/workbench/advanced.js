import { fft } from '../core/dsp.js';
import { MAX_SAMPLES, biquad, statistics, process } from './engine.js';
export function generateSignal({ kind, fs, duration, f0, f1, amplitude, noise = 0, seed = 42 }) {
  const n = Math.round(fs * duration);
  if (
    ![fs, duration, f0, f1, amplitude, noise].every(Number.isFinite) ||
    fs < 0.01 ||
    fs > 1e7 ||
    n < 16 ||
    n > MAX_SAMPLES ||
    duration <= 0 ||
    f0 <= 0 ||
    f1 <= 0 ||
    Math.max(f0, f1) >= fs / 2 ||
    amplitude < 0 ||
    amplitude > 1e6 ||
    noise < 0 ||
    noise > 1e6 ||
    !['sine', 'chirp', 'dual', 'impulse'].includes(kind)
  )
    throw Error('generator_bounds');
  let state = seed >>> 0;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const x = Float64Array.from({ length: n }, (_, i) => {
    const t = i / fs,
      p = 2 * Math.PI * f0 * t;
    let v =
      kind === 'chirp'
        ? Math.sin(2 * Math.PI * (f0 * t + ((f1 - f0) * t * t) / (2 * duration)))
        : kind === 'dual'
          ? 0.7 * Math.sin(p) + 0.3 * Math.sin(2 * Math.PI * f1 * t)
          : kind === 'impulse'
            ? i === Math.floor(n / 4)
              ? 1
              : 0
            : Math.sin(p);
    return amplitude * v + noise * (2 * rand() - 1);
  });
  return {
    fs,
    signals: [x],
    origin: 0,
    format: 'GEN',
    channels: 1,
    unit: 'U',
    generator: { kind, fs, duration, f0, f1, amplitude, noise, seed }
  };
}
// One-sided modified periodograms; periodic Hann; no detrending.
export function timeFrequency(x, fs, size = 512, maxFrames = 160) {
  const n = Math.min(size, 2 ** Math.floor(Math.log2(x.length)));
  if (
    n < 16 ||
    !Number.isFinite(fs) ||
    fs <= 0 ||
    !Number.isInteger(maxFrames) ||
    maxFrames < 2 ||
    !Number.isInteger(size) ||
    size < 16 ||
    size > 2048 ||
    size & (size - 1)
  )
    throw Error('analysis_bounds');
  const hop = Math.max(n / 2, Math.ceil((x.length - n) / (maxFrames - 1)));
  const frames = 1 + Math.floor((x.length - n) / hop),
    bins = n / 2 + 1;
  const density = new Float64Array(frames * bins),
    psd = new Float64Array(bins);
  const w = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  const scale = 1 / (fs * w.reduce((s, v) => s + v * v, 0));
  for (let j = 0; j < frames; j++) {
    const a = Float64Array.from(w, (v, i) => v * x[j * hop + i]);
    const z = fft(a);
    for (let k = 0; k < bins; k++) {
      const p = (z.re[k] ** 2 + z.im[k] ** 2) * scale * (k === 0 || k === n / 2 ? 1 : 2);
      density[j * bins + k] = p;
      psd[k] += p / frames;
    }
  }
  return {
    n,
    hop,
    frames,
    bins,
    df: fs / n,
    density,
    psd,
    firstCenter: n / (2 * fs),
    lastCenter: ((frames - 1) * hop + n / 2) / fs
  };
}
export function diagnostics(x, threshold) {
  if (!Number.isFinite(threshold) || threshold <= 0) throw Error('threshold_bounds');
  const s = statistics(x);
  let exceed = 0,
    zeroCrossings = 0;
  for (let i = 0; i < x.length; i++) {
    if (Math.abs(x[i]) >= threshold) exceed++;
    if (i && x[i] < 0 !== x[i - 1] < 0) zeroCrossings++;
  }
  return {
    crest: s.rms ? s.peak / s.rms : null,
    exceed,
    fraction: exceed / x.length,
    zeroCrossings
  };
}
export function serialValues(text, fs) {
  const lines = text
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean);
  if (
    lines.length < 16 ||
    lines.length > MAX_SAMPLES ||
    !Number.isFinite(fs) ||
    fs < 0.01 ||
    fs > 1e7 ||
    lines.some(
      x =>
        !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(x) ||
        !Number.isFinite(+x) ||
        Math.abs(+x) > 1e100
    )
  )
    throw Error('serial_data');
  return {
    fs,
    signals: [Float64Array.from(lines, Number)],
    origin: 0,
    format: 'SERIAL',
    channels: 1,
    unit: 'U',
    nominal: true
  };
}
export function pipelineCode(stages, fs, language = 'python') {
  process(new Float64Array(16), fs, stages);
  const py = language === 'python',
    lines = py
      ? [
          'import numpy as np',
          'from scipy.signal import lfilter',
          '',
          'def signal_lab(x):',
          '    x = np.asarray(x, dtype=np.float64).copy()'
        ]
      : ['function x = signal_lab(x)', 'x = double(x(:));'];
  const prefix = py ? '    ' : '  ',
    arr = a => (py ? '[' + a.join(', ') + ']' : '[' + a.join(' ') + ']');
  for (const s of stages) {
    if (s.bypass) continue;
    let line;
    if (['lowpass', 'highpass', 'bandpass', 'notch'].includes(s.type)) {
      const { b, a } = biquad(s.type, fs, +s.fc, +s.q);
      line = (py ? 'x = lfilter(' : 'x = filter(') + arr(b) + ', ' + arr(a) + ', x)';
    } else if (s.type === 'moving') {
      const n = Number(s.n);
      line = py
        ? 'x = lfilter(np.ones(' + n + ') / ' + n + ', [1.0], x)'
        : 'x = filter(ones(1,' + n + ') / ' + n + ', 1, x)';
    } else if (s.type === 'gain') line = 'x = x * ' + 10 ** (+s.db / 20);
    else if (s.type === 'dc') line = py ? 'x = x - np.mean(x)' : 'x = x - mean(x)';
    else if (s.type === 'normalize')
      line = py
        ? 'if np.max(np.abs(x)) > 0:\n        x = x / np.max(np.abs(x))'
        : 'if max(abs(x)) > 0, x = x / max(abs(x)); end';
    lines.push(prefix + line + (py ? '' : ';'));
  }
  lines.push(py ? '    return x' : 'end');
  return lines.join('\n') + '\n';
}
