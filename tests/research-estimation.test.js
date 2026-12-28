import test from 'node:test';
import assert from 'node:assert/strict';
import {
  estimationModules,
  butterBilinear,
  levinson,
  goertzel,
  polyphaseResample,
  windowedSinc,
  Q,
  Qinv
} from '../public/signal/research/estimation.js';

const mods = Object.fromEntries(estimationModules((fr, en) => en).map(m => [m.id, m]));
const run = (id, change = {}) => {
  const m = mods[id];
  return m.run({ ...Object.fromEntries(m.fields.map(f => [f.key, f.value])), ...change });
};
const num = v => parseFloat(String(v));

test('Gaussian tail Q and its inverse match reference values', () => {
  for (const [x, q] of [
    [0, 0.5],
    [1, 0.15865525393145707],
    [3, 0.0013498980316301035],
    [5, 2.866515718791939e-7],
    [-2, 0.9772498680518208]
  ])
    assert.ok(Math.abs(Q(x) - q) <= 1e-11 * Math.max(q, 1e-3), `Q(${x})`);
  assert.ok(Math.abs(Qinv(0.01) - 2.3263478740408408) < 1e-10);
  for (const p of [1e-6, 0.03, 0.5, 0.97])
    assert.ok(Math.abs(Q(Qinv(p)) - p) < 1e-12 * Math.max(1, p * 1e3));
});

test('RLS converges faster than LMS with a coloured input', () => {
  const r = run('rls'),
    floor = r.plots[0].series[2].data[0].y,
    first = j => r.plots[0].series[j].data.findIndex(p => p.y < floor + 3);
  const nR = first(0),
    nL = first(1);
  assert.ok(nR >= 0 && (nL < 0 || nR < nL / 4), `RLS ${nR}, LMS ${nL}`);
  assert.ok(num(r.metrics[3][1]) < num(r.metrics[4][1]) - 20, 'RLS misalignment far below LMS');
  assert.ok(num(r.metrics[5][1]) > 20, 'coloured input has a large eigenvalue spread');
  assert.equal(num(run('rls', { input: 'white' }).metrics[5][1]), 1);
});

test('bilinear Butterworth: −3 dB exactly at fc with pre-warping, warped without', () => {
  const fs = 8000;
  for (const type of ['lowpass', 'highpass'])
    for (const order of [1, 2, 5, 8])
      for (const fc of [300, 1000, 3500]) {
        const f = butterBilinear(order, fc, fs, type, true);
        assert.ok(Math.abs(f.response(fc) ** 2 - 0.5) < 1e-9, `${type} N=${order} fc=${fc}`);
        assert.ok(Math.max(...f.poles.map(p => Math.hypot(p.re, p.im))) < 1, 'stable');
        const g = butterBilinear(order, fc, fs, type, false),
          warped = (fs / Math.PI) * Math.atan((Math.PI * fc) / fs);
        assert.ok(
          Math.abs(g.response(warped) ** 2 - 0.5) < 1e-9,
          `warped ${type} N=${order} fc=${fc}`
        );
      }
  const r = run('bilinear', { prewarp: 'off', fc: 3500 });
  assert.ok(num(r.metrics[2][1]) < -1000, 'large warping error close to Nyquist');
});

test('polyphase resampling equals upsample–filter–downsample and saves multiplications', () => {
  const x = Array.from({ length: 50 }, (_, n) => Math.sin(n / 3) + 0.2 * Math.cos(n * 1.7));
  for (const [L, M] of [
    [3, 2],
    [1, 4],
    [5, 1],
    [2, 3]
  ]) {
    const h = windowedSinc(
        2 * 4 * Math.max(L, M, 2) + 1,
        1 / (2 * Math.max(L, M, 2)),
        'hamming'
      ).map(v => v * L),
      { y, mults } = polyphaseResample(x, h, L, M),
      v = new Array((x.length - 1) * L + 1).fill(0);
    x.forEach((val, i) => (v[i * L] = val));
    const full = Array.from({ length: v.length + h.length - 1 }, (_, n) =>
      h.reduce((acc, hk, k) => acc + (n - k >= 0 && n - k < v.length ? hk * v[n - k] : 0), 0)
    );
    y.forEach((val, m) => assert.ok(Math.abs(val - full[m * M]) < 1e-12, `L=${L} M=${M} m=${m}`));
    assert.ok(
      mults * Math.max(L, M) < h.length * full.length,
      'fewer multiplications than direct form'
    );
  }
  const h = windowedSinc(31, 0.2, 'blackman');
  assert.ok(Math.abs(h.reduce((a, b) => a + b, 0) - 1) < 1e-12, 'unit DC gain');
});

test('Levinson–Durbin matches a direct Toeplitz solve and gives |k| < 1', () => {
  const x = Array.from(
    { length: 400 },
    (_, n) => Math.sin(0.3 * n) + 0.5 * Math.sin(1.1 * n + 0.4) + 0.3 * Math.cos(2.3 * n * n)
  );
  const r = Array.from(
    { length: 9 },
    (_, k) => x.slice(0, x.length - k).reduce((acc, v, i) => acc + v * x[i + k], 0) / x.length
  );
  const p = 8,
    { a, k, E } = levinson(r, p);
  // Direct solve R a' = r by Gaussian elimination, a = [1, −a'].
  const R = Array.from({ length: p }, (_, i) =>
    Array.from({ length: p }, (_, j) => r[Math.abs(i - j)]).concat([r[i + 1]])
  );
  for (let c = 0; c < p; c++)
    for (let i = c + 1; i < p; i++) {
      const f = R[i][c] / R[c][c];
      for (let j = c; j <= p; j++) R[i][j] -= f * R[c][j];
    }
  const sol = new Array(p).fill(0);
  for (let i = p - 1; i >= 0; i--)
    sol[i] =
      (R[i][p] - R[i].slice(i + 1, p).reduce((acc, v, j) => acc + v * sol[i + 1 + j], 0)) / R[i][i];
  sol.forEach((v, i) => assert.ok(Math.abs(a[i + 1] + v) < 1e-8, `a${i + 1}`));
  assert.ok(k.every(v => Math.abs(v) < 1));
  assert.ok(Math.abs(E - (r[0] + a.slice(1).reduce((acc, v, i) => acc + v * r[i + 1], 0))) < 1e-10);
});

test('LPC recovers the AR(4) model at order 4 and the error power decreases with order', () => {
  const r4 = run('lpc'),
    r1 = run('lpc', { p: 1 });
  assert.ok(num(r4.metrics[4][1]) < 0.1, 'coefficients close to the true AR(4) model');
  assert.ok(
    Math.abs(num(r4.metrics[1][1]) - 1) < 0.1,
    'error power close to the excitation variance'
  );
  assert.ok(num(r1.metrics[1][1]) > num(r4.metrics[1][1]));
});

test('Goertzel decodes every DTMF key and equals the DFT bin power', () => {
  for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']) {
    const r = run('goertzel', { digit: key });
    assert.equal(r.metrics[0][1], key);
  }
  const x = Array.from({ length: 205 }, (_, n) => Math.sin(n * 0.37) + 0.3 * Math.cos(n * 1.21));
  for (const k of [18, 31, 42]) {
    let re = 0,
      im = 0;
    x.forEach((v, n) => {
      re += v * Math.cos((2 * Math.PI * k * n) / 205);
      im -= v * Math.sin((2 * Math.PI * k * n) / 205);
    });
    assert.ok(Math.abs(goertzel(x, k) - (re * re + im * im)) < 1e-8 * (re * re + im * im));
  }
  assert.equal(run('goertzel', { noise: 2 }).metrics[0][1], 'rejected');
});

test('ROC: above the chance diagonal, matches theory, independent of the waveform', () => {
  for (const waveform of ['sine', 'pulse', 'code']) {
    const r = run('roc', { waveform }),
      [th, emp] = r.plots[0].series;
    assert.ok(th.data.every(p => p.y >= p.x - 1e-12));
    assert.ok(Math.abs(num(r.metrics[2][1]) - num(r.metrics[1][1])) < 0.05, waveform + ' P_D');
    assert.ok(Math.abs(num(r.metrics[4][1]) - num(r.metrics[3][1])) < 0.02, waveform + ' AUC');
    assert.ok(emp.data.every(p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1));
  }
  assert.ok(num(run('roc', { snr: 15 }).metrics[1][1]) > 0.99);
  assert.ok(Math.abs(num(run('roc', { snr: -10 }).metrics[3][1]) - 0.5885) < 1e-3);
});
