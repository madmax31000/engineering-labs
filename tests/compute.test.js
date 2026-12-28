import test from 'node:test';
import assert from 'node:assert/strict';
import { makeComputer } from '../public/workbench/compute.js';

const fs = 8000,
  input = Float64Array.from(
    { length: 16384 },
    (_, i) => Math.sin((2 * Math.PI * 440 * i) / fs) + 0.1 * Math.sin(i * 1.7)
  );
const base = {
  id: 1,
  sourceKey: '1:0',
  input,
  fs,
  origin: 0,
  stages: [{ type: 'lowpass', fc: 1000, q: Math.SQRT1_2, bypass: false }],
  start: 0,
  length: 4096,
  fftSize: 1024,
  window: 'hann'
};
const plain = r =>
  JSON.parse(JSON.stringify(r, (k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)));

test('memoised results equal a fresh computation for every request', () => {
  const warm = makeComputer();
  const requests = [
    base,
    { ...base, start: 5000 },
    { ...base, fftSize: 4096, window: 'rect' },
    { ...base, stages: [{ type: 'highpass', fc: 200, q: Math.SQRT1_2, bypass: false }] },
    { ...base, tfSize: 256, threshold: 0.5 },
    { ...base, sourceKey: '2:0', input: input.map(v => 2 * v) }
  ];
  for (const r of requests) assert.deepEqual(plain(warm(r)), plain(makeComputer()(r)));
});
test('returned output is a copy: transferring it does not corrupt the cache', () => {
  const c = makeComputer(),
    first = c(base);
  structuredClone(first.output, { transfer: [first.output.buffer] });
  assert.equal(first.output.length, 0);
  assert.equal(c({ ...base, start: 100 }).output.length, input.length);
});
test('cache reuse makes window moves cheaper than full recomputation', () => {
  const big = Float64Array.from(
      { length: 524288 },
      (_, i) => Math.sin(i / 7) + 0.01 * Math.cos(i * 1.3)
    ),
    c = makeComputer(),
    req = {
      ...base,
      input: big,
      fs: 48000,
      sourceKey: 'big',
      stages: [
        { type: 'lowpass', fc: 2000, q: 0.7, bypass: false },
        { type: 'notch', fc: 50, q: 8, bypass: false }
      ]
    };
  let t = performance.now();
  c(req);
  const full = performance.now() - t;
  t = performance.now();
  c({ ...req, start: 200000, fftSize: 4096 });
  const partial = performance.now() - t;
  assert.ok(partial < full / 3, `partial ${partial.toFixed(1)} ms vs full ${full.toFixed(1)} ms`);
  console.log(`# 524288 samples: full ${full.toFixed(0)} ms, window move ${partial.toFixed(0)} ms`);
});
