import test from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../public/core/dsp.js';
const eq = (a, b, tol = 1e-10) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);
test('FFT impulse has flat spectrum', () => {
  const { re, im } = d.fft([1, 0, 0, 0, 0, 0, 0, 0]);
  re.forEach(v => eq(v, 1));
  im.forEach(v => eq(v, 0));
});
test('FFT matches direct DFT for deterministic input', () => {
  const x = [1, 3, -2, 7, 0.2, 0, 5, -1],
    { re, im } = d.fft(x);
  for (let k = 0; k < x.length; k++) {
    let a = 0,
      b = 0;
    x.forEach((v, n) => {
      a += v * Math.cos((-d.TAU * k * n) / x.length);
      b += v * Math.sin((-d.TAU * k * n) / x.length);
    });
    eq(re[k], a);
    eq(im[k], b);
  }
});
test('reject invalid FFT length', () => assert.throws(() => d.fft([1, 2, 3]), RangeError));
test('single tone one-sided magnitude', () => {
  const s = d.spectrum(
    d.samples(t => 2 * d.sine(32, t), 1024, 1024),
    1024
  );
  eq(s[32].y, 2);
  eq(s[31].y, 0);
  eq(s[32].x, 32);
});
test('DC and Nyquist are not doubled', () => {
  const s = d.spectrum([3, 1, 3, 1, 3, 1, 3, 1], 8);
  eq(s[0].y, 2);
  eq(s[4].y, 1);
});
test('alias folding', () => {
  eq(d.alias(35, 50), 15);
  eq(d.alias(80, 50), 20);
  eq(d.alias(10, 50), 10);
  eq(d.alias(25, 50), 25);
});
test('signed alias produces identical samples', () => {
  for (let n = 0; n < 100; n++) eq(d.sine(35, n / 50), d.sine(-15, n / 50));
});
test('IIR step closed form', () => {
  const fs = 1000,
    fc = 10,
    a = Math.exp((-d.TAU * fc) / fs),
    y = d.lowpass(Array(100).fill(1), fs, fc);
  y.forEach((v, i) => eq(v, 1 - a ** (i + 1)));
});
test('low pass and residual reconstruct input', () => {
  const x = [1, 0.5, -2, 0, 3],
    l = d.lowpass(x, 1000, 20),
    h = d.highpass(x, 1000, 20);
  x.forEach((v, i) => eq(v, l[i] + h[i]));
});
test('convolution known sequence', () =>
  assert.deepEqual(d.convolve([1, 2, 3], [1, -1]), [1, 1, 1, -3]));
test('convolution identity / empty', () => {
  assert.deepEqual(d.convolve([1, 2], [1]), [1, 2]);
  assert.deepEqual(d.convolve([], [1]), []);
});
test('AM creates sidebands at expected magnitudes', () => {
  const fs = 1024,
    s = d.spectrum(
      d.samples(t => d.am(t, 100, 10, 0.5), fs, fs),
      fs
    );
  eq(s[100].y, 1);
  eq(s[90].y, 0.25);
  eq(s[110].y, 0.25);
});
test('FM beta zero is carrier', () => {
  for (let i = 0; i < 100; i++) {
    const t = i / 1000;
    eq(d.fm(t, 100, 10, 0), Math.cos(d.TAU * 100 * t));
  }
});
test('QAM unit average energy and unique points', () => {
  for (const n of [4, 16, 64]) {
    const c = d.constellation(n);
    eq(c.reduce((a, p) => a + p.x * p.x + p.y * p.y, 0) / n, 1);
    assert.equal(new Set(c.map(p => p.x + ',' + p.y)).size, n);
  }
});
test('QAM fixed seed reproducible; high SNR lower SER', () => {
  const lo = d.noisyConstellation(16, 0, 1024),
    hi = d.noisyConstellation(16, 30, 1024);
  assert.deepEqual(lo, d.noisyConstellation(16, 0, 1024));
  assert.ok(lo.ser > hi.ser);
  eq(hi.ser, 0);
});

import { niceTicks, tickLabel } from '../public/core/plot.js';
test('axis ticks are round 1-2-5 values inside the limits (v2)', () => {
  for (const [a, b, n] of [
    [0, 0.16, 5],
    [-1.2, 1.3, 4],
    [0, 4000, 5],
    [-60, 0, 4],
    [0, 12.566, 5],
    [1e-4, 3e-4, 4],
    [-15, 15, 5]
  ]) {
    const { step, values } = niceTicks(a, b, n),
      mantissa = step / 10 ** Math.floor(Math.log10(step) + 1e-12);
    assert.ok(
      [1, 2, 5].some(m => Math.abs(mantissa - m) < 1e-9),
      `${a}..${b}: step ${step}`
    );
    assert.ok(values.length >= 3 && values.length <= 2 * n + 1, `${a}..${b}: ${values}`);
    for (const v of values) {
      assert.ok(v >= a - 1e-12 && v <= b + 1e-12);
      assert.ok(Math.abs(v / step - Math.round(v / step)) < 1e-9);
    }
  }
  assert.deepEqual(
    niceTicks(0, 0.16, 5).values.map(v => tickLabel(v, 0.05)),
    ['0', '0.05', '0.10', '0.15']
  );
});
