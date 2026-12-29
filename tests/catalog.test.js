import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../public/signal/catalog.js';
import { makeModules, GROUP_BUILDERS } from '../public/signal/experiments.js';

test('catalogue is in sync with the models (run node scripts/catalog.mjs)', () => {
  const fr = makeModules(a => a),
    en = makeModules((a, b) => b);
  assert.deepEqual(
    catalog.map(({ id, chapter, icon, name }) => ({ id, chapter, icon, name })),
    fr.map((m, i) => ({
      id: m.id,
      chapter: m.chapter,
      icon: m.icon,
      name: [m.name[0], en[i].name[1]]
    }))
  );
});

test('catalogue group of each experiment is the module that defines it (lazy loading)', async () => {
  const { GROUPS } = await import('../public/signal/groups.js');
  assert.deepEqual(Object.keys(GROUPS).sort(), Object.keys(GROUP_BUILDERS).sort());
  for (const [group, load] of Object.entries(GROUPS)) {
    const ids = (await load())(a => a).map(m => m.id);
    assert.deepEqual(
      ids,
      catalog.filter(c => c.group === group).map(c => c.id),
      group
    );
  }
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
