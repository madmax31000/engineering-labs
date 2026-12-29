export const TAU = 2 * Math.PI;
export const sine = (f, t, phase = 0) => Math.sin(TAU * f * t + phase);
export function samples(fn, fs, n) {
  return Array.from({ length: n }, (_, i) => fn(i / fs));
}
/** Radix-2 FFT of a real sequence. Returns {re, im}; length must be a power of two. */
export function fft(input) {
  return fftComplex(Float64Array.from(input), new Float64Array(input.length));
}
/** In-place radix-2 decimation-in-time FFT, X[k] = Σ x[n] e^{−j2πkn/N}. */
export function fftComplex(re, im) {
  const n = re.length;
  if (n < 1 || n & (n - 1)) throw new RangeError('FFT length must be a power of two');
  if (im.length !== n) throw new RangeError('FFT real and imaginary lengths differ');
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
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
/** Inverse FFT, x[n] = (1/N) Σ X[k] e^{+j2πkn/N}, via conjugation. Does not modify inputs. */
export function ifft(re, im) {
  const n = re.length,
    r = Float64Array.from(re),
    i = Float64Array.from(im, v => -v);
  fftComplex(r, i);
  for (let k = 0; k < n; k++) {
    r[k] /= n;
    i[k] = -i[k] / n;
  }
  return { re: r, im: i };
}
/**
 * Discrete analytic signal z = x + jH{x}, computed in the frequency domain
 * (same definition as scipy.signal.hilbert): keep DC and Nyquist, double
 * positive frequencies, zero negative frequencies. The sequence is treated as
 * one period of a periodic signal, so non-periodic edges show circular effects.
 */
export function analytic(x) {
  const n = x.length,
    { re, im } = fft(x);
  for (let k = 1; k < n; k++) {
    const h = k < n / 2 ? 2 : k === n / 2 ? 1 : 0;
    re[k] *= h;
    im[k] *= h;
  }
  return ifft(re, im);
}
/** Direct-form I biquad (or any order) with zero initial state: a[0] must be 1. */
export function filterIIR(b, a, x) {
  const y = new Float64Array(x.length);
  for (let n = 0; n < x.length; n++) {
    let v = 0;
    for (let k = 0; k < b.length; k++) if (n - k >= 0) v += b[k] * x[n - k];
    for (let k = 1; k < a.length; k++) if (n - k >= 0) v -= a[k] * y[n - k];
    y[n] = v;
  }
  return y;
}
/** Complex frequency response of b/a at normalized angular frequency w (rad/sample). */
export function freqResponse(b, a, w) {
  const ev = c => {
    let re = 0,
      im = 0;
    c.forEach((v, k) => {
      re += v * Math.cos(-w * k);
      im += v * Math.sin(-w * k);
    });
    return [re, im];
  };
  const [nr, ni] = ev(b),
    [dr, di] = ev(a),
    den = dr * dr + di * di;
  return { re: (nr * dr + ni * di) / den, im: (ni * dr - nr * di) / den };
}
/**
 * Audio EQ biquads after R. Bristow-Johnson, "Cookbook formulae for audio EQ
 * biquad filter coefficients" (shelf slope S = 1). Returns normalized {b, a}.
 */
export function rbj(type, fs, f0, gainDb, q = Math.SQRT1_2) {
  const A = 10 ** (gainDb / 40),
    w = (TAU * f0) / fs,
    c = Math.cos(w),
    sn = Math.sin(w),
    alpha = type === 'peaking' ? sn / (2 * q) : (sn / 2) * Math.SQRT2,
    r = 2 * Math.sqrt(A) * alpha;
  let b, a;
  if (type === 'peaking') {
    b = [1 + alpha * A, -2 * c, 1 - alpha * A];
    a = [1 + alpha / A, -2 * c, 1 - alpha / A];
  } else if (type === 'lowshelf') {
    b = [
      A * (A + 1 - (A - 1) * c + r),
      2 * A * (A - 1 - (A + 1) * c),
      A * (A + 1 - (A - 1) * c - r)
    ];
    a = [A + 1 + (A - 1) * c + r, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - r];
  } else if (type === 'highshelf') {
    b = [
      A * (A + 1 + (A - 1) * c + r),
      -2 * A * (A - 1 + (A + 1) * c),
      A * (A + 1 + (A - 1) * c - r)
    ];
    a = [A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r];
  } else throw new RangeError('Unknown RBJ filter type');
  return { b: b.map(v => v / a[0]), a: a.map(v => v / a[0]) };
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

/** Complementary error function (Chebyshev fit, fractional error < 1.2e-7). */
export function erfc(x) {
  const z = Math.abs(x),
    t = 1 / (1 + 0.5 * z),
    y =
      t *
      Math.exp(
        -z * z -
          1.26551223 +
          t *
            (1.00002368 +
              t *
                (0.37409196 +
                  t *
                    (0.09678418 +
                      t *
                        (-0.18628806 +
                          t *
                            (0.27886807 +
                              t *
                                (-1.13520398 +
                                  t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))
      );
  return x >= 0 ? y : 2 - y;
}
