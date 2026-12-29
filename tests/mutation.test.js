// Non-regression for the counter-audit of 29 Dec 2026, defect 3: the mutation runner must never
// report a detection when no validator can run (missing interpreter, broken environment).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { MUTATIONS, VALIDATORS } from '../scripts/mutation.mjs';

test('mutation runner: broken interpreter -> exit 2, no CAUGHT', () => {
  const run = spawnSync(process.execPath, ['scripts/mutation.mjs'], {
    encoding: 'utf8',
    env: { ...process.env, PYTHON: '/bin/false' }
  });
  assert.equal(run.status, 2, run.stdout + run.stderr);
  assert.doesNotMatch(run.stdout, /CAUGHT/);
  assert.match(run.stdout, /environment broken/);
});

test('mutation runner: nonexistent interpreter -> exit 2, no CAUGHT', () => {
  const run = spawnSync(process.execPath, ['scripts/mutation.mjs'], {
    encoding: 'utf8',
    env: { ...process.env, PYTHON: '/nonexistent/python' }
  });
  assert.equal(run.status, 2, run.stdout + run.stderr);
  assert.doesNotMatch(run.stdout, /CAUGHT/);
});

test('mutation list keeps the regressions of both counter-audits, each with a specific signature', () => {
  for (const tag of [
    'counter-audit 1',
    'counter-audit 2a',
    'counter-audit 2b',
    'inventory: omitted eye',
    'STFT: ignore requested window size',
    'default noise: eye',
    'default noise: autocorrelation',
    'default noise: matched'
  ]) {
    const m = MUTATIONS.find(x => x[0].startsWith(tag));
    assert.ok(m, tag);
    assert.ok(m[5] instanceof RegExp && m[5].source.length > 8, tag + ' signature');
  }
  for (const m of MUTATIONS) assert.ok(VALIDATORS[m[4]], m[0] + ': known suite');
});
