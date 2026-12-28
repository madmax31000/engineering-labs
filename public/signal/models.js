import { TAU, spectrum, gaussian, freqResponse } from '../core/dsp.js';
export const mean = x => x.reduce((s, v) => s + v, 0) / x.length;
export const energy = x => x.reduce((s, v) => s + v * v, 0);
export const power = x => energy(x) / x.length;
export const sinc = x => (Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
/**
 * Window weights. Symmetric (period n−1) suits FIR design (linear phase);
 * periodic (period n, SciPy's get_window default) suits spectral analysis.
 */
export function windowWeights(n, type, periodic = false) {
  const p = periodic ? n : n - 1;
  return Array.from({ length: n }, (_, i) =>
    type === 'hann'
      ? 0.5 - 0.5 * Math.cos((TAU * i) / p)
      : type === 'hamming'
        ? 0.54 - 0.46 * Math.cos((TAU * i) / p)
        : 1
  );
}
/** One-sided amplitude spectrum with a periodic window, corrected for coherent gain. */
export function windowSpectrum(x, fs, type) {
  const w = windowWeights(x.length, type, true),
    gain = mean(w);
  return spectrum(
    x.map((v, i) => v * w[i]),
    fs
  ).map(p => ({ ...p, y: p.y / gain }));
}
export function quantize(x, bits) {
  const levels = 2 ** bits,
    step = 2 / (levels - 1);
  return Math.max(-1, Math.min(1, -1 + Math.round((x + 1) / step) * step));
}
export function squareSeries(t, f, n) {
  let y = 0;
  for (let k = 0; k < n; k++) {
    const h = 2 * k + 1;
    y += ((4 / Math.PI) * Math.sin(TAU * f * h * t)) / h;
  }
  return y;
}
export function firLowpass(n, fc, fs) {
  const w = windowWeights(n, 'hamming'),
    h = w.map((v, i) => ((v * 2 * fc) / fs) * sinc(((2 * fc) / fs) * (i - (n - 1) / 2))),
    sum = h.reduce((a, b) => a + b, 0);
  return h.map(v => v / sum);
}
export function response(h, fs, n = 300) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const f = (i * fs) / (2 * n);
    let re = 0,
      im = 0;
    h.forEach((v, k) => {
      re += v * Math.cos((-TAU * f * k) / fs);
      im += v * Math.sin((-TAU * f * k) / fs);
    });
    return { x: f, y: Math.hypot(re, im) };
  });
}
export function correlate(x, y) {
  const out = [];
  for (let lag = -(y.length - 1); lag <= x.length - 1; lag++) {
    let sum = 0;
    for (let i = 0; i < y.length; i++)
      if (i + lag >= 0 && i + lag < x.length) sum += x[i + lag] * y[i];
    out.push({ x: lag, y: sum });
  }
  return out;
}
export function addNoise(x, snr, seed = 123) {
  const g = gaussian(seed),
    sigma = Math.sqrt(power(x) / 10 ** (snr / 10)),
    noise = x.map(() => g() * sigma);
  return { noise, noisy: x.map((v, i) => v + noise[i]), sigma };
}
/** |H(e^jω)| of the complex first-order system (1−z₀z⁻¹)/(1−p₀z⁻¹); two-sided if requested. */
export function dtftPoleZero(rp, rz, theta, fs, n = 360, twoSided = false) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const w = twoSided ? (TAU * i) / n - Math.PI : (Math.PI * i) / n;
    const a = 1 + rz * rz - 2 * rz * Math.cos(w - theta),
      b = 1 + rp * rp - 2 * rp * Math.cos(w - theta);
    return { x: (w * fs) / TAU, y: Math.sqrt(a / b) };
  });
}
/** |H(e^jω)| for conjugate pole and zero pairs: real coefficients, symmetric response. */
export function dtftConjugatePair(rp, rz, theta, fs, n = 360) {
  const b = [1, -2 * rz * Math.cos(theta), rz * rz],
    a = [1, -2 * rp * Math.cos(theta), rp * rp];
  return Array.from({ length: n + 1 }, (_, i) => {
    const w = (Math.PI * i) / n,
      h = freqResponse(b, a, w);
    return { x: (w * fs) / TAU, y: Math.hypot(h.re, h.im) };
  });
}
export function ofdmSymbol(n, spacing) {
  const time = Array.from({ length: 256 }, (_, i) => i / 256 / spacing);
  return {
    time,
    carrier: Array.from({ length: n }, (_, k) =>
      time.map(t => Math.cos(TAU * (k + 1) * spacing * t))
    ),
    sum: time.map(t =>
      Array.from({ length: n }, (_, k) => Math.cos(TAU * (k + 1) * spacing * t)).reduce(
        (a, b) => a + b,
        0
      )
    )
  };
}
export const doppler = (v, fc, c = 299792458) => (2 * v * fc) / c;
