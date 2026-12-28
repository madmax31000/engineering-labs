import test from 'node:test';
import assert from 'node:assert/strict';
import { makeModules } from '../public/signal/experiments.js';
import { chartSummary, chartTable } from '../public/core/chart-data.js';

test('every chart of every experiment has a text summary and a data alternative', () => {
  for (const lang of ['fr', 'en']) {
    for (const m of makeModules((a, b) => (lang === 'fr' ? a : b))) {
      const r = m.run(Object.fromEntries(m.fields.map(f => [f.key, f.value])));
      for (const p of r.plots) {
        const s = chartSummary(p, lang),
          t = chartTable(p, lang);
        assert.ok(s.startsWith(p.title) && !/NaN|undefined/.test(s), m.id + ': ' + s);
        assert.ok(/<table>|<p>/.test(t) && !/NaN|undefined/.test(t), m.id);
        assert.ok(
          (t.match(/<tr>/g) || []).length <= p.series.length * 27,
          m.id + ': table too long'
        );
      }
    }
  }
});
test('table values follow the page language and escape markup', () => {
  const p = {
    title: 'A <b>',
    legend: 'x / y',
    series: [{ data: [{ x: 0.5, y: 1.25 }] }, { data: [{ x: 1, y: 2 }] }],
    opts: { xlabel: 't (s)' }
  };
  assert.match(chartTable(p, 'fr'), /<td>0,5<\/td><td>1,25<\/td>/);
  assert.match(chartTable(p, 'en'), /<td>0.5<\/td><td>1.25<\/td>/);
  assert.match(chartTable(p, 'fr'), /A &lt;b&gt; — x/);
});
