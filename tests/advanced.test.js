import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSignal,
  timeFrequency,
  diagnostics,
  serialValues,
  pipelineCode
} from '../public/workbench/advanced.js';
const g = (over = {}) =>
  generateSignal({ kind: 'sine', fs: 2048, duration: 2, f0: 64, f1: 400, amplitude: 1, ...over });
for (const kind of ['sine', 'chirp', 'dual', 'impulse'])
  test('generator ' + kind, () => {
    const r = g({ kind });
    assert.equal(r.signals[0].length, 4096);
    assert.ok(r.signals[0].every(Number.isFinite));
    assert.equal(r.generator.kind, kind);
  });
test('seeded noise reproducibility', () => assert.deepEqual(g({ noise: 0.2 }), g({ noise: 0.2 })));
for (const o of [{ f0: 1024 }, { duration: 1e6 }, { noise: -1 }, { fs: 0 }, { kind: 'bad' }])
  test('generator rejects ' + JSON.stringify(o), () =>
    assert.throws(() => g(o), /generator_bounds/)
  );
for (const n of [256, 512, 1024, 2048])
  test('PSD integrates tone power ' + n, () => {
    const r = timeFrequency(g().signals[0], 2048, n);
    assert.ok(Math.abs(r.psd.reduce((a, b) => a + b, 0) * r.df - 0.5) < 1e-10);
    assert.equal(r.psd.indexOf(Math.max(...r.psd)), 64 / r.df);
  });
test('DC one-sided PSD', () => {
  const r = timeFrequency(new Float64Array(512).fill(2), 512, 256);
  assert.ok(Math.abs(r.psd.reduce((a, b) => a + b, 0) * r.df - 4) < 1e-10);
});
test('short data adaptation', () =>
  assert.equal(timeFrequency(new Float64Array(30), 1000, 512).n, 16));
test('frame bound', () =>
  assert.ok(timeFrequency(new Float64Array(524288), 2048, 2048).frames <= 160));
test('zero diagnostics', () =>
  assert.deepEqual(diagnostics(new Float64Array(16), 1), {
    crest: null,
    exceed: 0,
    fraction: 0,
    zeroCrossings: 0
  }));
test('threshold inclusive', () => assert.equal(diagnostics([-2, 0, 2, 0], 2).fraction, 0.5));
test('invalid threshold', () => assert.throws(() => diagnostics([1], 0), /threshold_bounds/));
test('serial nominal', () => {
  const r = serialValues(Array.from({ length: 16 }, (_, i) => i).join('\r\n'), 200);
  assert.equal(r.nominal, true);
  assert.equal(r.signals[0][15], 15);
});
for (const line of ['NaN', 'header', '1,2', '1e101'])
  test('serial reject ' + line, () =>
    assert.throws(() => serialValues(Array(16).fill(line).join('\n'), 200), /serial_data/)
  );
test('code export bypass', () => {
  const c = pipelineCode([{ type: 'gain', db: 6, bypass: true }, { type: 'dc' }], 1000);
  assert.ok(c.includes('np.mean'));
  assert.ok(!c.includes('1.995'));
});
test('MATLAB filename function', () =>
  assert.match(
    pipelineCode([{ type: 'moving', n: 3 }], 1000, 'matlab'),
    /function x = signal_lab\(x\)/
  ));
test('code export writes the moving-average length as a number (v2)', () => {
  for (const language of ['python', 'matlab']) {
    const c = pipelineCode([{ type: 'moving', n: '08' }], 1000, language);
    assert.ok(c.includes('ones(' + (language === 'python' ? '8)' : '1,8)')), c);
    assert.ok(!c.includes('08'));
  }
});
