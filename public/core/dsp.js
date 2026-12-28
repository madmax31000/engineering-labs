export const TAU = 2 * Math.PI;
export const sine = (f, t, phase = 0) => Math.sin(TAU * f * t + phase);
export function samples(fn, fs, n) {
  return Array.from({ length: n }, (_, i) => fn(i / fs));
}
export function fft(input) {
  const n = input.length;
  if (n < 1 || n & (n - 1)) throw new RangeError('FFT length must be a power of two');
  const re = Float64Array.from(input),
    im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let len = 2; len <= n; len *= 2) {
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const a = (-TAU * k) / len,
          c = Math.cos(a),
          s = Math.sin(a),
          j = i + k,
          l = j + len / 2,
          x = re[l] * c - im[l] * s,
          y = re[l] * s + im[l] * c;
        re[l] = re[j] - x;
        im[l] = im[j] - y;
        re[j] += x;
        im[j] += y;
      }
  }
  return { re, im };
}
export function spectrum(input, fs) {
  const { re, im } = fft(input),
    n = input.length;
  return Array.from({ length: n / 2 + 1 }, (_, k) => ({
    x: (k * fs) / n,
    y: (Math.hypot(re[k], im[k]) / n) * (k === 0 || k === n / 2 ? 1 : 2)
  }));
}
export function alias(f, fs) {
  return Math.abs(((((f + fs / 2) % fs) + fs) % fs) - fs / 2);
}
export function lowpass(input, fs, fc) {
  const a = Math.exp((-TAU * fc) / fs);
  let y = 0;
  return input.map(x => (y = a * y + (1 - a) * x));
}
export function highpass(input, fs, fc) {
  const lp = lowpass(input, fs, fc);
  return input.map((x, i) => x - lp[i]);
}
export function convolve(a, b) {
  if (!a.length || !b.length) return [];
  const out = Array(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) out[i + j] += a[i] * b[j];
  return out;
}
export function am(t, fc, fm, m) {
  return (1 + m * sine(fm, t)) * Math.cos(TAU * fc * t);
}
export function fm(t, fc, fm, beta) {
  return Math.cos(TAU * fc * t + beta * sine(fm, t));
}
export function constellation(order) {
  if (![4, 16, 64].includes(order)) throw new RangeError('Unsupported QAM order');
  const m = Math.sqrt(order),
    norm = Math.sqrt((2 * (order - 1)) / 3);
  return Array.from({ length: order }, (_, i) => ({
    x: (2 * (i % m) - m + 1) / norm,
    y: (2 * Math.floor(i / m) - m + 1) / norm
  }));
}
// Seeded RNG for reproducible experiments; Box-Muller Gaussian noise.
export function gaussian(seed = 123) {
  let s = seed >>> 0;
  const rand = () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) + 1) / 4294967297;
  return () => Math.sqrt(-2 * Math.log(rand())) * Math.cos(TAU * rand());
}
export function noisyConstellation(order, snr, count = 256, seed = 123) {
  const c = constellation(order),
    g = gaussian(seed),
    sigma = Math.sqrt(10 ** (-snr / 10) / 2);
  let errors = 0;
  const points = Array.from({ length: count }, (_, i) => {
    const symbol = c[i % order],
      x = symbol.x + sigma * g(),
      y = symbol.y + sigma * g();
    let nearest = 0,
      best = Infinity;
    for (let j = 0; j < c.length; j++) {
      let d = (x - c[j].x) ** 2 + (y - c[j].y) ** 2;
      if (d < best) {
        best = d;
        nearest = j;
      }
    }
    if (nearest !== i % order) errors++;
    return { x, y };
  });
  return { points, reference: c, ser: errors / count };
}
