import test from 'node:test';
import assert from 'node:assert/strict';
import { parseConfig, normalizeConfig } from '../public/workbench/config.js';
import { generateSignal } from '../public/workbench/advanced.js';
import { process } from '../public/workbench/engine.js';

const exported = {
  version: '1.0.0-rc.1',
  chain: [
    { type: 'dc', bypass: false },
    { type: 'lowpass', fc: 80, q: 0.70710678, bypass: false },
    { type: 'moving', n: '8', bypass: true }
  ],
  settings: {
    view: '.1',
    position: 250,
    fftSize: '8192',
    window: 'rect',
    tfSize: '1024',
    threshold: 0.5
  },
  generator: {
    kind: 'chirp',
    fs: 2048,
    duration: 2,
    f0: 10,
    f1: 400,
    amplitude: 1,
    noise: 0.05,
    seed: 42
  }
};

test('an exported report restores chain, settings and generator', () => {
  const c = parseConfig(JSON.stringify(exported));
  assert.deepEqual(c.chain[2], { type: 'moving', bypass: true, n: 8 });
  assert.equal(c.settings.fftSize, '8192');
  assert.equal(c.settings.position, 250);
  assert.equal(c.generator.kind, 'chirp');
});
test('restored session reproduces the same output exactly', () => {
  const c = parseConfig(JSON.stringify(exported)),
    a = generateSignal(exported.generator),
    b = generateSignal(c.generator);
  assert.deepEqual(
    Array.from(process(b.signals[0], b.fs, c.chain)),
    Array.from(
      process(
        a.signals[0],
        a.fs,
        exported.chain.map(s => ({ ...s, n: Number(s.n) }))
      )
    )
  );
});
test('malformed configurations are rejected with a specific code', () => {
  const bad = [
    ['{', 'config_format'],
    ['[]', 'config_format'],
    [JSON.stringify({}), 'config_chain'],
    [JSON.stringify({ chain: [{ type: 'eval' }] }), 'config_stage'],
    [JSON.stringify({ chain: [{ type: '__proto__' }] }), 'config_stage'],
    [JSON.stringify({ chain: [{ type: 'gain', db: 'x' }] }), 'config_parameter'],
    [JSON.stringify({ chain: [{ type: 'lowpass', fc: 10 }] }), 'config_parameter'],
    [JSON.stringify({ chain: [], settings: { window: 'blackman' } }), 'config_setting'],
    [JSON.stringify({ chain: [], generator: { kind: 'sine', fs: 'a' } }), 'config_generator'],
    [JSON.stringify({ chain: Array(33).fill({ type: 'dc' }) }), 'config_chain']
  ];
  for (const [text, code] of bad) assert.throws(() => parseConfig(text), new RegExp(code), text);
  assert.throws(() => normalizeConfig(null), /config_format/);
});
