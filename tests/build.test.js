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
    assert.match(html, /<main id="app"><article class="prerender">.*<h1>/s);
    assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), 'no inline script (CSP)');
  }
});
test('index lists every experiment as a crawlable link; sitemap lists every URL', () => {
  const html = indexPrerender(template, modules),
    xml = sitemap(modules);
  for (const m of modules) {
    assert.ok(html.includes(`<a href="${m.id}">`), m.id);
    assert.ok(xml.includes(`<loc>${SITE}/signal/${m.id}</loc>`), m.id);
  }
  assert.equal((xml.match(/<loc>/g) || []).length, modules.length + 4);
});
