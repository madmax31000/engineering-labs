import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../public/signal/models.js';
import * as d from '../public/core/dsp.js';
import { makeModules } from '../public/signal/experiments.js';
import { equations, equationIds } from '../public/signal/equations.js';
import { chapters } from '../public/signal/curriculum.js';
import { mathSource } from '../public/signal/math-source.js';
const near = (a, b, tol = 1e-10) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
test('sinusoid mean power and RMS: integer cycles', () => {
  const x = d.samples(t => 2 * d.sine(5, t), 1000, 1000);
  near(m.power(x), 2);
  near(Math.sqrt(m.power(x)), Math.sqrt(2));
  near(m.energy(x) / 1000, 2);
});
test('square series first harmonic and half-wave symmetry', () => {
  near(m.squareSeries(0.25, 1, 1), 4 / Math.PI);
  near(m.squareSeries(0.12, 1, 9), -m.squareSeries(0.62, 1, 9));
});
test('window endpoints and coherent amplitude for on-bin sinusoid', () => {
  const w = m.windowWeights(256, 'hann');
  near(w[0], 0);
  near(w[255], 0);
  near(m.mean(w), 255 / 512);
  const x = d.samples(t => d.sine(32, t), 256, 256);
  near(m.windowSpectrum(x, 256, 'rect')[32].y, 1);
  near(m.windowSpectrum(x, 256, 'hann')[32].y, 1, 1e-12); // periodic Hann: exact on-bin amplitude
});
test('uniform quantizer endpoints and worst-case error', () => {
  for (const bits of [2, 4, 8, 12]) {
    near(m.quantize(-1, bits), -1);
    near(m.quantize(1, bits), 1);
    const q = 2 / (2 ** bits - 1);
    for (let i = 0; i < 1000; i++) {
      const x = -1 + (2 * i) / 999;
      assert.ok(Math.abs(x - m.quantize(x, bits)) <= q / 2 + 1e-9);
    }
  }
});
test('FIR symmetric impulse and DC normalization', () => {
  const h = m.firLowpass(21, 70, 512);
  near(
    h.reduce((a, b) => a + b, 0),
    1
  );
  h.forEach((v, i) => near(v, h[h.length - 1 - i]));
  const resp = m.response(h, 512);
  near(resp[0].y, 1);
  assert.ok(resp.at(-1).y < 0.01);
});
test('linear cross-correlation with exact delayed impulse', () => {
  const r = m.correlate([0, 0, 1, 0], [1, 0, 0, 0]);
  assert.deepEqual(
    r.reduce((a, b) => (b.y > a.y ? b : a)),
    { x: 2, y: 1 }
  );
});
test('pole-zero cancellation produces flat unity response', () => {
  m.dtftPoleZero(0.8, 0.8, Math.PI / 3, 1000).forEach(p => near(p.y, 1));
});
test('seeded AWGN deterministic and approximate target power', () => {
  const x = d.samples(t => d.sine(10, t), 1000, 10000),
    a = m.addNoise(x, 10),
    b = m.addNoise(x, 10);
  assert.deepEqual(a, b);
  near(m.power(a.noise), m.power(x) / 10, 0.004);
});
test('OFDM tones orthogonal over one symbol', () => {
  const { carrier } = m.ofdmSymbol(8, 25);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++)
      near(m.mean(carrier[i].map((v, k) => v * carrier[j][k])), i === j ? 0.5 : 0);
});
test('radar Doppler sign, scale, stationary target', () => {
  near(m.doppler(0, 10e9), 0);
  near(m.doppler(-20, 10e9), -m.doppler(20, 10e9));
  near(m.doppler(15, 10e9, 3e8), 1000);
});
test('all available experiments have one or more semantic MathML equations and valid chapters', () => {
  const mods = makeModules((a, b) => a);
  // 70 original experiments plus the research groups (no experiment may disappear).
  assert.ok(mods.length >= 76, String(mods.length));
  assert.equal(new Set(mods.map(m => m.id)).size, mods.length);
  assert.equal(equationIds.length, 18);
  for (const m of mods) {
    assert.ok(chapters.some(c => c.id === m.chapter));
    const markup = m.math ? m.math.map(mathSource).join('') : equations(m.id);
    assert.ok(markup.includes('<math'));
    assert.ok(markup.includes('<mi>'));
    assert.ok(!markup.includes('undefined'));
  }
});
const models = makeModules((a, b) => a);
const run = (id, changes = {}) => {
  const m = models.find(x => x.id === id);
  return m.run({ ...Object.fromEntries(m.fields.map(f => [f.key, f.value])), ...changes });
};
test('Hamming exhaustively corrects every single-bit error for all 16 messages', () => {
  for (let word = 0; word < 16; word++)
    for (let err = 0; err <= 7; err++) {
      const { metrics } = run('hamming', { word, err });
      assert.equal(metrics[0][1], metrics[2][1]);
      assert.equal(metrics[1][1], err);
    }
});
test('Butterworth cutoff stays at -3.0103 dB at each order', () => {
  for (let n = 1; n <= 8; n++) {
    const data = run('butterworth', { n, fc: 50 }).plots[0].series[0].data;
    near(data[50].y, Math.SQRT1_2);
    near(data[0].y, 1);
    assert.ok(data.every((p, i) => i === 0 || p.y <= data[i - 1].y));
  }
});
test('orthonormal Haar transform preserves signal energy', () => {
  for (const edge of [0, 0.5, 2]) {
    const { metrics } = run('haar', { edge });
    near(+metrics[0][1], +metrics[1][1], 0.001);
  }
});
test('beamforming peak aligns with commanded direction', () => {
  for (const theta of [-60, -20, 0, 20, 60]) {
    const a = run('beamforming', { theta }).plots[0].series[0].data;
    const peak = a.reduce((p, q) => (p.y > q.y ? p : q));
    near(peak.x, theta);
    near(peak.y, 1);
  }
});
test('matched filter locates noiseless delayed signal', () => {
  for (const delay of [5, 25, 60]) {
    const { metrics } = run('matched', { delay, noise: 0 });
    assert.equal(metrics[1][1], delay);
  }
});
test('STFT chirp ridge follows rising instantaneous frequency', () => {
  const { plots } = run('stft', { f0: 20, f1: 100, n: 128 });
  const a = plots[1].series[0].data;
  const centers = [...new Set(a.map(p => p.x))];
  for (const t of centers) {
    const peak = a.filter(p => p.x === t).reduce((p, q) => (p.z > q.z ? p : q));
    assert.ok(Math.abs(peak.y - (20 + 80 * t)) <= 8);
  }
});

// v2: models that compute their displayed result (previously closed forms or constants).
test('analytic signal: H{cos} = sin and DC/Nyquist handling', () => {
  const N = 256,
    x = Array.from(
      { length: N },
      (_, i) => 0.3 + Math.cos((2 * Math.PI * 9 * i) / N) + 0.2 * (-1) ** i
    ),
    z = d.analytic(x);
  z.re.forEach((v, i) => near(v, x[i], 1e-12));
  z.im.forEach((v, i) => near(v, Math.sin((2 * Math.PI * 9 * i) / N), 1e-12));
});
test('inverse FFT round trip on a complex sequence', () => {
  const re = Float64Array.from({ length: 64 }, (_, i) => Math.sin(i)),
    im = Float64Array.from({ length: 64 }, (_, i) => Math.cos(3 * i)),
    a = Float64Array.from(re),
    b = Float64Array.from(im);
  d.fftComplex(a, b);
  const back = d.ifft(a, b);
  back.re.forEach((v, i) => near(v, re[i], 1e-12));
  back.im.forEach((v, i) => near(v, im[i], 1e-12));
});
test('RBJ sections reach the set gain at DC, f0 and Nyquist', () => {
  for (const g of [-12, -3, 0, 4, 12]) {
    const db = (q, w) =>
      20 * Math.log10(Math.hypot(d.freqResponse(q.b, q.a, w).re, d.freqResponse(q.b, q.a, w).im));
    near(db(d.rbj('lowshelf', 8192, 250, g), 0), g, 1e-9);
    near(db(d.rbj('peaking', 8192, 800, g, 1), (2 * Math.PI * 800) / 8192), g, 1e-9);
    near(db(d.rbj('highshelf', 8192, 2500, g), Math.PI), g, 1e-9);
  }
});
test('Hilbert model measures a -90 degree shift for every carrier', () => {
  for (const f of [5, 20, 50]) assert.equal(run('hilbert', { f }).metrics[0][1], '-90.00°');
});
test('SSB phasing keeps one line and rejects the other sideband', () => {
  for (const side of ['usb', 'lsb']) {
    const r = run('ssb', { side, fm: 10, index: 1 }),
      sp = r.plots[1].series[0].data,
      peak = sp.reduce((a, b) => (b.y > a.y ? b : a));
    assert.equal(peak.x, side === 'usb' ? 90 : 70);
    near(peak.y, 1, 1e-9);
    assert.ok(parseFloat(r.metrics[2][1]) < -200);
  }
});
test('flat equalizer is transparent; boosted bands raise measured gain', () => {
  const flat = run('equalizer', { low: 0, mid: 0, high: 0 });
  for (const [, v] of flat.metrics) near(parseFloat(v.split('→ ')[1]), 0, 1e-9);
  const boost = run('equalizer', { low: 12, mid: -12, high: 12 }).metrics.map(([, v]) =>
    parseFloat(v.split('→ ')[1])
  );
  assert.ok(boost[0] > 10 && boost[1] < -10 && boost[2] > 8); // bands overlap: not exactly the setting
});
test('envelope: Hilbert detector is exact for mu <= 1; RC detector leaves ripple', () => {
  assert.ok(+run('envelope', { detector: 'hilbert', index: 0.8 }).metrics[0][1] < 1e-9);
  assert.ok(+run('envelope', { detector: 'rc', index: 0.8 }).metrics[0][1] > 0.01);
  assert.ok(+run('envelope', { detector: 'hilbert', index: 2 }).metrics[0][1] > 0.1); // overmodulation
});
test('pole-zero stability and conjugate symmetry', () => {
  assert.equal(run('polezero', { rp: 0.95 }).metrics[2][1], 'Stable');
  const conj = run('polezero', { pair: 'conjugate' }).plots[1].series[0].data;
  near(conj[0].x, 0);
  near(conj.at(-1).x, 500);
  const cplx = run('polezero', { pair: 'complex' }).plots[1].series[0].data;
  near(cplx[0].x, -500);
});
test('LMS verdict follows the mean-convergence bound 2/E[x^2]', () => {
  assert.equal(run('adaptive', { mu: 0.15 }).metrics[4][1], 'Converge');
  assert.equal(run('adaptive', { mu: 3 }).metrics[4][1], 'Converge'); // > 2/max x², < 2/E[x²]
  assert.equal(run('adaptive', { mu: 5 }).metrics[4][1], 'Diverge');
});
test('pole on the unit circle is marginal, not BIBO-stable', () => {
  assert.match(run('stability', { a: 1 }).metrics[1][1], /Marginal/);
  assert.equal(run('stability', { a: 0.85 }).metrics[1][1], 'Stable');
  assert.equal(run('stability', { a: -1.15 }).metrics[1][1], 'Instable');
});
