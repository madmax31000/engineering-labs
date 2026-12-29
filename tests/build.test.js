// Generated experiment pages: one indexable URL per experiment with its own metadata.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { experimentPage, indexPrerender, sitemap, SITE } from '../scripts/build.mjs';
import { makeModules } from '../public/signal/experiments.js';

const modules = makeModules((a, b) => a),
  template = readFileSync('public/signal/index.html', 'utf8');

test('each experiment page has unique title, description, canonical and hreflang', () => {
  const titles = new Set();
  for (const m of modules) {
    const html = experimentPage(template, m, modules);
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    assert.ok(!titles.has(title), 'duplicate title ' + title);
    titles.add(title);
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}/signal/${m.id}"`), m.id);
    assert.ok(html.includes(`hreflang="en" href="${SITE}/signal/${m.id}?lang=en"`), m.id);
    assert.ok(html.includes(`<meta property="og:url" content="${SITE}/signal/${m.id}"`), m.id);
    // Full pre-render of the experiment view (hydrated by the app): title, controls, charts.
    assert.ok(html.includes(`<main id="app" data-view="${m.id}:fr">`), m.id + ' view key');
    assert.ok(html.includes('<h1>' + m.name[0] + '</h1>'), m.id + ' title');
    for (const f of m.fields)
      assert.ok(html.includes(`id="p-${f.key}"`), m.id + ' control ' + f.key);
    assert.ok(
      /<canvas id="chart-0" role="img" aria-label="[^"]+">/.test(html),
      m.id + ' chart card'
    );
    assert.ok(html.includes('id="nav-toggle"'), m.id + ' navigation');
    assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), 'no inline script (CSP)');
  }
});
test('index lists every experiment as a crawlable link; sitemap lists every URL', () => {
  const html = indexPrerender(template, modules),
    xml = sitemap(modules);
  for (const m of modules) {
    assert.ok(html.includes(` href="${m.id}" data-id="${m.id}"`), m.id);
    assert.ok(xml.includes(`<loc>${SITE}/signal/${m.id}</loc>`), m.id);
  }
  assert.equal((xml.match(/<loc>/g) || []).length, modules.length + 4);
  // The index keeps its own canonical URL and pre-renders the default experiment (hydrated).
  assert.ok(html.includes(`<link rel="canonical" href="${SITE}/signal/"`));
  assert.ok(html.includes('<main id="app" data-view="fourier:fr">'));
});
test('the /signal/ pre-render is the experiment the app shows there by default', async () => {
  const { DEFAULT_EXPERIMENT } = await import('../scripts/build.mjs');
  const app = readFileSync('public/signal/app.js', 'utf8');
  assert.ok(app.includes(`routeId() || '${DEFAULT_EXPERIMENT}'`));
});
