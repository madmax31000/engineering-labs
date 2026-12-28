// Guards for the static site: strict CSP compatibility, metadata and crawl files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const walk = dir =>
  readdirSync(dir).flatMap(f =>
    statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]
  );
const files = walk('public');
const html = files.filter(f => f.endsWith('.html'));
const js = files.filter(f => f.endsWith('.js'));

test('CSP header is strict and complete', () => {
  const headers = Object.fromEntries(
    JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers.map(h => [h.key, h.value])
  );
  const csp = headers['Content-Security-Policy'];
  for (const d of [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'"
  ])
    assert.ok(csp.includes(d), d);
  assert.ok(!/unsafe-inline|unsafe-eval|\*/.test(csp));
  assert.equal(headers['X-Frame-Options'], 'DENY');
  assert.match(headers['Permissions-Policy'], /serial=\(self\)/);
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
});
for (const f of html)
  test('CSP-compatible markup and share metadata: ' + f, () => {
    const s = readFileSync(f, 'utf8');
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(s), 'inline script');
    assert.ok(!/<style/i.test(s), 'inline <style>');
    assert.ok(!/\sstyle\s*=/i.test(s), 'style attribute');
    assert.ok(!/\son[a-z]+\s*=/i.test(s), 'inline event handler');
    for (const tag of [
      'rel="icon"',
      'property="og:image"',
      'property="og:title"',
      'name="description"',
      'rel="canonical"'
    ])
      assert.ok(s.includes(tag), tag);
  });
test('scripts avoid eval and inline style attributes in generated markup', () => {
  for (const f of js) {
    const s = readFileSync(f, 'utf8');
    assert.ok(!/\beval\(|new Function\(/.test(s), f + ': eval');
    assert.ok(!/style=["']/.test(s), f + ': style attribute in generated HTML');
  }
});
test('robots.txt and sitemap reference existing pages', () => {
  assert.match(readFileSync('public/robots.txt', 'utf8'), /Sitemap: https:\/\/.+\/sitemap\.xml/);
  const urls = [
    ...readFileSync('public/sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/[^/]+(\/[^<]*)<\/loc>/g)
  ].map(m => m[1]);
  assert.ok(urls.length >= 4);
  for (const u of urls)
    assert.ok(existsSync(join('public', u, u.endsWith('/') ? 'index.html' : '')), u);
  for (const asset of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'og-image.png'])
    assert.ok(existsSync(join('public', asset)), asset);
});
