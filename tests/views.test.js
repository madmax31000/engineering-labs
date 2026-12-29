// Pre-rendering and hydration contract (performance work, 29 Dec 2026): the build writes the
// exact view the app would render, and the app hydrates it without rebuilding the DOM. This is
// only correct if every model is deterministic and the page holds exactly the shared template.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeModules } from '../public/signal/experiments.js';
import { experimentHTML, navHTML, ordered, viewKey } from '../public/signal/views.js';
import { experimentPage } from '../scripts/build.mjs';

const modules = ordered(makeModules(a => a));
const template = readFileSync('public/signal/index.html', 'utf8');
const defaults = m => Object.fromEntries(m.fields.map(f => [f.key, f.value]));

test('every model is deterministic (pre-rendered metrics and tables match the drawn charts)', () => {
  const again = ordered(makeModules(a => a));
  for (const [i, m] of modules.entries())
    assert.equal(
      JSON.stringify(m.run(defaults(m))),
      JSON.stringify(again[i].run(defaults(again[i]))),
      m.id
    );
});

test('each page pre-renders exactly the shared templates (hydration contract)', () => {
  for (const m of modules) {
    const state = defaults(m),
      v = {
        lang: 'fr',
        modules,
        active: m,
        state,
        cursor: 0.43,
        navOpen: false,
        view: 'experiment'
      },
      html = experimentPage(template, m, modules);
    assert.ok(
      html.includes(
        `<main id="app" data-view="${viewKey(m.id, 'fr')}">${experimentHTML(v, m.run(state))}</main>`
      ),
      m.id + ': view'
    );
    assert.ok(
      html.includes(
        `<aside id="nav" aria-label="Expériences" data-label-fr="Expériences" data-label-en="Experiments">${navHTML(v)}</aside>`
      ),
      m.id + ': nav'
    );
  }
});

test('pre-rendered charts carry their text summaries and table slots; no inline style or script', () => {
  for (const m of modules) {
    const html = experimentPage(template, m, modules),
      plots = m.run(defaults(m)).plots;
    for (let i = 0; i < plots.length; i++) {
      assert.ok(
        new RegExp(`<canvas id="chart-${i}" role="img" aria-label="[^"]+">`).test(html),
        m.id + ' summary ' + i
      );
      // The sampled data table is filled by the app after hydration (one per task).
      assert.ok(
        html.includes(`<div class="sr-only" id="chart-data-${i}"></div>`),
        m.id + ' table slot ' + i
      );
    }
    assert.ok(!/\sstyle="/.test(html), m.id + ': no style attribute (CSP)');
    assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), m.id + ': no inline script (CSP)');
  }
});

test('data tables split into top-level parts that rebuild the same HTML (progressive insertion)', async () => {
  const { chartTable } = await import('../public/core/chart-data.js');
  for (const m of modules)
    for (const p of m.run(defaults(m)).plots)
      for (const lang of ['fr', 'en']) {
        const html = chartTable(p, lang),
          parts = html.match(/<table>[\s\S]*?<\/table>|<p>[\s\S]*?<\/p>/g) || [];
        assert.equal(parts.join(''), html, m.id + ' ' + lang);
      }
});
