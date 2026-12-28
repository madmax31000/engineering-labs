// Behavioural tests of the communication-chain and radar experiments.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  commsModules,
  berSimulate,
  berTheory,
  raisedCosine,
  rootRaisedCosine,
  isiChannel,
  wienerTaps,
  cfarAlpha,
  normal,
  erfc
} from '../public/signal/research/comms.js';
import { convolve } from '../public/core/dsp.js';

const models = Object.fromEntries(commsModules((a, b) => b).map(m => [m.id, m]));
const run = (id, change = {}) => {
  const m = models[id];
  return m.run({ ...Object.fromEntries(m.fields.map(f => [f.key, f.value])), ...change });
};
const num = v => parseFloat(String(v));

test('erfc fit matches reference values', () => {
  for (const [x, v] of [
    [0, 1],
    [0.5, 0.4795001221869535],
    [1, 0.15729920705028513],
    [3, 2.209049699858544e-5]
  ])
    assert.ok(Math.abs(erfc(x) - v) <= 1.2e-7 * v + 1e-12, `erfc(${x})`);
});
test('normal generator has zero mean and unit variance', () => {
  const g = normal(3);
  let s = 0,
    q = 0;
  const n = 200000;
  for (let i = 0; i < n; i++) {
    const v = g();
    s += v;
    q += v * v;
  }
  assert.ok(Math.abs(s / n) < 4 / Math.sqrt(n));
  assert.ok(Math.abs(q / n - 1) < 4 * Math.sqrt(2 / n));
});
test('BER decreases with Eb/N0 and 16-QAM needs more energy than BPSK', () => {
  for (const mod of ['bpsk', 'qpsk', 'qam16']) {
    const pts = run('ber', { mod }).plots[0].series[1].data;
    for (let i = 1; i < pts.length; i++)
      assert.ok(pts[i].y < pts[i - 1].y, `${mod} at ${pts[i].x} dB`);
  }
  for (let e = 0; e <= 12; e += 2) assert.ok(berTheory('qam16', e) > berTheory('bpsk', e));
  const sim = berSimulate('qpsk', 4, 1004);
  assert.ok(
    Math.abs(sim.errors / sim.bits - berTheory('qpsk', 4)) <
      5 * Math.sqrt(berTheory('qpsk', 4) / sim.bits)
  );
});
test('raised cosine has zero ISI; RRC cascade approximates it', () => {
  for (const beta of [0, 0.25, 0.5, 1])
    for (let k = 1; k <= 5; k++)
      assert.ok(Math.abs(raisedCosine(k, beta)) < 1e-12, `β=${beta} k=${k}`);
  assert.ok(Math.abs(rootRaisedCosine(3, 0.35)) > 1e-3); // a single RRC is not Nyquist
  assert.ok(num(run('raisedcosine', { shape: 'rrc' }).metrics[1][1]) < 2e-3);
  assert.ok(num(run('raisedcosine', { shape: 'rc' }).metrics[1][1]) > 2e-2); // RC on both sides: ISI
  // Singular points of the closed forms are continuous.
  for (const beta of [0.2, 0.35, 0.5])
    assert.ok(
      Math.abs(raisedCosine(1 / (2 * beta) + 1e-7, beta) - raisedCosine(1 / (2 * beta), beta)) <
        1e-6
    );
});
test('zero forcing removes most ISI without noise; MMSE beats ZF at low SNR', () => {
  const h = isiChannel(0.5),
    c = convolve(h, wienerTaps(h, 21, 11, 0));
  const residual = c.reduce((s, v, k) => s + (v - (k === 11 ? 1 : 0)) ** 2, 0);
  assert.ok(residual < 1e-4, `residual ISI ${residual}`);
  const zf = num(run('equalization', { method: 'zf', snr: 8 }).metrics[2][1]),
    mmse = num(run('equalization', { method: 'mmse', snr: 8 }).metrics[2][1]);
  assert.ok(mmse < zf);
  const lms = run('equalization', { method: 'lms' }).metrics;
  assert.ok(num(lms[1][1]) < num(lms[0][1]) / 3, 'LMS reduces the MSE');
});
test('PLL steady-state error tends to zero for phase step and frequency offset', () => {
  for (const detector of ['sine', 'linear']) {
    const r = run('pll', { detector, bn: 0.04 }),
      e = r.plots[0].series[0].data;
    assert.ok(Math.abs(e.at(-1).y) < 0.01, `${detector}: ${e.at(-1).y}°`);
    assert.ok(Math.abs(e[299].y) < 0.01);
  }
});
test('range-Doppler peak at the true bin; second target appears', () => {
  for (const [range, velocity] of [
    [12, 5],
    [25.5, -10]
  ]) {
    const r = run('rangedoppler', { range, velocity, targets: 'one', snr: 10 }),
      dR = num(r.metrics[2][1]),
      dv = num(r.metrics[3][1]);
    assert.ok(Math.abs(num(r.metrics[0][1]) - range) <= dR / 2 + 1e-3);
    assert.ok(Math.abs(num(r.metrics[1][1]) - velocity) <= dv / 2 + 1e-3);
  }
  const heat = run('rangedoppler', { targets: 'two', snr: 10 }).plots[0].series[0];
  const near = heat.data.filter(p => Math.abs(p.x - 20) < 0.6 && Math.abs(p.y + 7) < 0.7);
  assert.ok(Math.max(...near.map(p => p.z)) > -8, 'second target near −6 dB');
});
test('CA-CFAR keeps the false-alarm rate near its target', () => {
  assert.ok(Math.abs((1 + cfarAlpha(16, 1e-3) / 16) ** -16 - 1e-3) < 1e-15);
  const r = run('cfar', { pfa: -2, snr: 15 }),
    [k, n] = String(r.metrics[1][1])
      .split(/[ /=]+/)
      .map(Number);
  assert.ok(Math.abs(k / n - 1e-2) < 5 * Math.sqrt(1e-2 / n));
  assert.ok(num(r.metrics[3][1]) >= 2, 'detects the isolated targets');
});
test('all models are fast enough for interactive use', () => {
  for (const m of Object.values(models)) {
    run(m.id);
    const t = performance.now();
    run(m.id);
    assert.ok(performance.now() - t < 1000, m.id);
  }
});
