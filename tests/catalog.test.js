import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../public/signal/catalog.js';
import { makeModules } from '../public/signal/experiments.js';

test('landing catalogue is in sync with the models (run node scripts/catalog.mjs)', () => {
  const fr = makeModules(a => a),
    en = makeModules((a, b) => b);
  assert.deepEqual(
    catalog,
    fr.map((m, i) => ({ id: m.id, chapter: m.chapter, name: [m.name[0], en[i].name[1]] }))
  );
});

import { readFileSync } from 'node:fs';
test('experiment counts written in static pages match the catalogue', () => {
  for (const f of ['public/index.html', 'public/signal/index.html']) {
    const counts = [...readFileSync(f, 'utf8').matchAll(/(\d+) (?:expériences|experiments)/g)].map(
      m => +m[1]
    );
    assert.ok(counts.length > 0, f);
    for (const n of counts) assert.equal(n, catalog.length, f);
  }
});
