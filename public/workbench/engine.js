import { fft } from '../core/dsp.js';
export const MAX_SAMPLES = 524288,
  MAX_FILE = 32 * 1024 * 1024,
  MAX_STAGES = 12;
const fail = code => {
  throw new Error(code);
};
const finite = (x, code = 'invalid_number') => {
  if (!Number.isFinite(x)) fail(code);
  return x;
};
const validRate = fs => {
  if (!Number.isFinite(fs) || fs < 0.01 || fs > 1e7) fail('invalid_rate');
  return fs;
};
function checkLength(n) {
  if (n < 16) fail('too_short');
  if (n > MAX_SAMPLES) fail('too_long');
}
function bounded(a) {
  for (const x of a) if (!Number.isFinite(x) || Math.abs(x) > 1e100) fail('invalid_number');
  return a;
}
const str = (dv, o, n) => String.fromCharCode(...new Uint8Array(dv.buffer, dv.byteOffset + o, n));
export function readWav(bytes) {
  const d = new DataView(bytes);
  if (d.byteLength < 44 || str(d, 0, 4) !== 'RIFF' || str(d, 8, 4) !== 'WAVE') fail('wav_format');
  const limit = d.getUint32(4, true) + 8;
  if (limit > d.byteLength || limit < 44) fail('wav_format');
  let fmt, offset, size;
  for (let p = 12; p + 8 <= limit; ) {
    let id = str(d, p, 4),
      n = d.getUint32(p + 4, true),
      o = p + 8;
    if (o + n > limit) fail('wav_format');
    if (id === 'fmt ' && !fmt) {
      if (n < 16) fail('wav_format');
      fmt = {
        tag: d.getUint16(o, true),
        channels: d.getUint16(o + 2, true),
        fs: d.getUint32(o + 4, true),
        align: d.getUint16(o + 12, true),
        bits: d.getUint16(o + 14, true)
      };
      // WAVE_FORMAT_EXTENSIBLE standard PCM/IEEE_FLOAT GUID, equal container/valid bits.
      if (fmt.tag === 65534) {
        if (n < 40 || d.getUint16(o + 16, true) < 22 || d.getUint16(o + 18, true) !== fmt.bits)
          fail('wav_format');
        const guid = Array.from(new Uint8Array(bytes, o + 24, 16));
        const suffix = [0, 0, 0, 0, 16, 0, 128, 0, 0, 170, 0, 56, 155, 113];
        if (guid.slice(2).some((v, i) => v !== suffix[i])) fail('wav_format');
        fmt.tag = guid[0] + 256 * guid[1];
      }
    } else if (id === 'data' && offset === undefined) {
      offset = o;
      size = n;
    }
    p = o + n + (n % 2);
  }
  if (!fmt || offset === undefined) fail('wav_format');
  let { tag, channels, fs, align, bits } = fmt;
  if (
    ![1, 2].includes(channels) ||
    !((tag === 1 && [8, 16, 24, 32].includes(bits)) || (tag === 3 && bits === 32)) ||
    align !== (channels * bits) / 8 ||
    size % align
  )
    fail('wav_unsupported');
  validRate(fs);
  const n = size / align;
  checkLength(n);
  const signals = Array.from({ length: channels }, () => new Float64Array(n));
  const width = bits / 8;
  for (let i = 0; i < n; i++)
    for (let ch = 0; ch < channels; ch++) {
      const p = offset + i * align + ch * width;
      let x;
      if (tag === 3) x = d.getFloat32(p, true);
      else if (bits === 8) x = (d.getUint8(p) - 128) / 128;
      else if (bits === 16) x = d.getInt16(p, true) / 32768;
      else if (bits === 24) {
        let v = d.getUint8(p) | (d.getUint8(p + 1) << 8) | (d.getUint8(p + 2) << 16);
        if (v & 0x800000) v -= 0x1000000;
        x = v / 8388608;
      } else x = d.getInt32(p, true) / 2147483648;
      signals[ch][i] = finite(x);
    }
  signals.forEach(bounded);
  return { fs, signals, origin: 0, format: 'WAV', bits, channels, unit: 'FS' };
}
/**
 * Strict decimal parser. With decimalComma (only when columns are separated by
 * ';' or tab, as in French spreadsheet exports), a single ',' is the decimal mark.
 */
const num = (s, decimalComma = false) => {
  let x = s.trim().replace(/^"|"$/g, '');
  if (decimalComma && /^[-+]?(?:\d+,\d*|,\d+)(?:e[-+]?\d+)?$/i.test(x)) x = x.replace(',', '.');
  if (!x || !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(x)) fail('csv_numeric');
  return finite(Number(x), 'csv_numeric');
};
export function readCsv(text, manualFs) {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(x => x && !x.startsWith('#'));
  if (lines.length > MAX_SAMPLES + 1) fail('too_long');
  if (!lines.length) fail('too_short');
  const sep = lines[0].includes(';') ? ';' : lines[0].includes('\t') ? '\t' : ',',
    decimalComma = sep !== ',';
  const fields = l => l.split(sep);
  const header = fields(lines[0]);
  const comparison = header.map(x => x.trim().toLowerCase()).join(',') === 'time_s,input,output';
  if (header.length > 2 && !comparison) fail('csv_columns');
  let hasHeader = false;
  // Accept a single header row only when all fields are explicit identifiers.
  // Letters may be accented (temps, durée) and units may use µ, °, %.
  if (header.every(s => /^[\s"]*[\p{L}_][\p{L}\p{N}_ ()/\[\] .°%µ-]*[\s"]*$/u.test(s)))
    hasHeader = true;
  const cols = header.length;
  const n = lines.length - Number(hasHeader);
  checkLength(n);
  const x = new Float64Array(n),
    second = comparison ? new Float64Array(n) : null,
    times = cols >= 2 ? new Float64Array(n) : null;
  for (let i = 0; i < n; i++) {
    const f = fields(lines[i + Number(hasHeader)]);
    if (f.length !== cols) fail('csv_columns');
    if (times) times[i] = num(f[0], decimalComma);
    x[i] = num(f[comparison ? 1 : cols - 1], decimalComma);
    if (second) second[i] = num(f[2], decimalComma);
  }
  let fs,
    origin = 0;
  if (times) {
    origin = times[0];
    const dt = (times[n - 1] - origin) / (n - 1);
    if (!(dt > 0)) fail('csv_time');
    for (let i = 1; i < n; i++)
      if (
        !(times[i] > times[i - 1]) ||
        Math.abs(times[i] - times[i - 1] - dt) >
          Math.max(dt * 0.001, Number.EPSILON * Math.max(1, Math.abs(times[i])) * 2)
      )
        fail('csv_time');
    fs = validRate(1 / dt);
  } else fs = validRate(Number(manualFs));
  return {
    fs,
    signals: second ? [bounded(x), bounded(second)] : [bounded(x)],
    origin,
    format: 'CSV',
    channels: second ? 2 : 1,
    comparison,
    unit: 'U'
  };
}
export function channelData(source, index = 0) {
  if (index === 'mix' && source.signals.length === 2)
    return Float64Array.from(source.signals[0], (v, i) => (v + source.signals[1][i]) / 2);
  return source.signals[Number(index)] || source.signals[0];
}
export function statistics(x) {
  let sum = 0,
    sq = 0,
    peak = 0;
  for (const v of x) {
    sum += v;
    sq += v * v;
    peak = Math.max(peak, Math.abs(v));
  }
  return { mean: sum / x.length, rms: Math.sqrt(sq / x.length), peak, dc: sum / x.length };
}
export const STAGES = [
  'lowpass',
  'highpass',
  'bandpass',
  'notch',
  'moving',
  'gain',
  'dc',
  'normalize'
];
export function biquad(type, fs, fc, q = Math.SQRT1_2) {
  validRate(fs);
  if (!(fc >= fs * 1e-6 && fc <= fs * (0.5 - 1e-6) && q >= 0.1 && q <= 50)) fail('filter_bounds');
  const w = (2 * Math.PI * fc) / fs,
    c = Math.cos(w),
    a = Math.sin(w) / (2 * q),
    d = 1 + a;
  let b;
  if (type === 'lowpass') b = [(1 - c) / 2, 1 - c, (1 - c) / 2];
  else if (type === 'highpass') b = [(1 + c) / 2, -1 - c, (1 + c) / 2];
  else if (type === 'bandpass') b = [a, 0, -a];
  else if (type === 'notch') b = [1, -2 * c, 1];
  else fail('invalid_stage');
  return { b: b.map(x => x / d), a: [1, (-2 * c) / d, (1 - a) / d] };
}
export function applyBiquad(x, coeff) {
  const [b0, b1, b2] = coeff.b,
    [, a1, a2] = coeff.a,
    y = new Float64Array(x.length);
  let z1 = 0,
    z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i],
      o = b0 * v + z1;
    z1 = b1 * v - a1 * o + z2;
    z2 = b2 * v - a2 * o;
    y[i] = o;
  }
  return y;
}
export function process(input, fs, stages) {
  if (stages.length > MAX_STAGES) fail('too_many_stages');
  let x = Float64Array.from(input);
  for (const s of stages) {
    if (s.bypass) continue;
    if (!STAGES.includes(s.type)) fail('invalid_stage');
    if (['lowpass', 'highpass', 'bandpass', 'notch'].includes(s.type))
      x = applyBiquad(x, biquad(s.type, fs, Number(s.fc), Number(s.q)));
    else if (s.type === 'moving') {
      const n = Number(s.n);
      if (!Number.isInteger(n) || n < 1 || n > 4096) fail('moving_bounds');
      let sum = 0;
      const y = new Float64Array(x.length);
      for (let i = 0; i < x.length; i++) {
        sum += x[i] - (i >= n ? x[i - n] : 0);
        y[i] = sum / n;
      }
      x = y;
    } else if (s.type === 'gain') {
      const db = Number(s.db);
      if (!Number.isFinite(db) || Math.abs(db) > 60) fail('gain_bounds');
      const g = 10 ** (db / 20);
      x = x.map(v => v * g);
    } else if (s.type === 'dc') {
      let mean = statistics(x).mean;
      x = x.map(v => v - mean);
    } else if (s.type === 'normalize') {
      const peak = statistics(x).peak;
      if (peak > 0) x = x.map(v => v / peak);
    }
    bounded(x);
  }
  return x;
}
export function spectrumAt(x, fs, start = 0, size = 32768, window = 'hann') {
  const n = Math.min(size, 2 ** Math.floor(Math.log2(x.length)));
  if (n < 16) fail('too_short');
  const from = Math.max(0, Math.min(x.length - n, Math.round(start)));
  const a = new Float64Array(n);
  let gain = 0;
  for (let i = 0; i < n; i++) {
    const w = window === 'rect' ? 1 : 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); // periodic Hann (SciPy default)
    a[i] = x[from + i] * w;
    gain += w;
  }
  const z = fft(a),
    amplitude = new Float64Array(n / 2 + 1);
  for (let k = 0; k < amplitude.length; k++)
    amplitude[k] = (Math.hypot(z.re[k], z.im[k]) / gain) * (k === 0 || k === n / 2 ? 1 : 2);
  let peak = 1;
  for (let i = 2; i < amplitude.length; i++) if (amplitude[i] > amplitude[peak]) peak = i;
  return {
    n,
    start: from,
    df: fs / n,
    amplitude,
    peakHz: amplitude[peak] > 0 ? (peak * fs) / n : null
  };
}
export function waveEnvelope(x, fs, start = 0, length = x.length, max = 1600, origin = 0) {
  const end = Math.min(x.length, start + length),
    step = Math.max(1, Math.ceil((end - start) / max)),
    data = [];
  for (let i = start; i < end; i += step) {
    if (step === 1) {
      data.push({ x: origin + i / fs, y: x[i] });
      continue;
    }
    let lo = i,
      hi = i;
    for (let j = i + 1; j < Math.min(end, i + step); j++) {
      if (x[j] < x[lo]) lo = j;
      if (x[j] > x[hi]) hi = j;
    }
    for (const j of lo === hi ? [lo] : [lo, hi].sort((a, b) => a - b))
      data.push({ x: origin + j / fs, y: x[j] });
  }
  return data;
}
export function csvExport(input, output, fs, origin = 0) {
  const rows = ['time_s,input,output'];
  for (let i = 0; i < input.length; i++)
    rows.push([origin + i / fs, input[i], output[i]].join(','));
  return rows.join('\n') + '\n';
}
export function wavExport(output, fs) {
  if (!Number.isInteger(fs) || fs < 1 || fs > 1e7) fail('wav_rate');
  // IEEE float WAV: an 18-byte fmt chunk with cbSize = 0 is required for non-PCM
  // formats, followed by the fact chunk (sample count). Data starts at byte 58.
  const n = output.length,
    head = 58,
    d = new DataView(new ArrayBuffer(head + 4 * n));
  const write = (i, s) => [...s].forEach((v, j) => d.setUint8(i + j, v.charCodeAt(0)));
  write(0, 'RIFF');
  d.setUint32(4, d.byteLength - 8, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  d.setUint32(16, 18, true);
  d.setUint16(20, 3, true);
  d.setUint16(22, 1, true);
  d.setUint32(24, fs, true);
  d.setUint32(28, fs * 4, true);
  d.setUint16(32, 4, true);
  d.setUint16(34, 32, true);
  d.setUint16(36, 0, true);
  write(38, 'fact');
  d.setUint32(42, 4, true);
  d.setUint32(46, n, true);
  write(50, 'data');
  d.setUint32(54, n * 4, true);
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(output[i]) || Math.abs(output[i]) > 3.402823466e38) fail('wav_range');
    d.setFloat32(head + i * 4, output[i], true);
  }
  return d.buffer;
}
export function demo() {
  const fs = 2048,
    n = 8192;
  const a = Float64Array.from(
    { length: n },
    (_, i) =>
      0.8 * Math.sin((2 * Math.PI * 30 * i) / fs) +
      0.35 * Math.sin((2 * Math.PI * 240 * i) / fs) +
      0.12
  );
  return { fs, signals: [a], origin: 0, format: 'DEMO', channels: 1, unit: 'U' };
}
