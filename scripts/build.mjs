// Static build: copies public/ to dist/ and generates one indexable page per
// experiment (dist/signal/<id>.html, served as /signal/<id> with cleanUrls),
// with its own title, description, canonical URL and pre-rendered content.
import { cp, rm, readFile, writeFile } from 'node:fs/promises';
import { makeModules } from '../public/signal/experiments.js';
import { chapters } from '../public/signal/curriculum.js';
import { mathSource } from '../public/signal/math-source.js';
import { bibliography } from '../public/signal/bibliography.js';
import { equations } from '../public/signal/equations.js';
import { LEVELS, LEVEL_OF, refsFor } from '../public/signal/metadata.js';

export const SITE = 'https://engineering-labs-bay.vercel.app';
const esc = s =>
  String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Replace the content attribute / href of the first matching tag. */
const setAttr = (html, pattern, value) => {
  if (!pattern.test(html)) throw Error('build: pattern not found ' + pattern);
  return html.replace(pattern, (m, before) => before + esc(value) + '"');
};

export function experimentPage(template, m, modules) {
  const url = `${SITE}/signal/${m.id}`,
    title = `${m.name[0]} — Signal Lab`,
    chapter = chapters.find(c => c.id === m.chapter),
    index = modules.indexOf(m);
  let html = template.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  html = setAttr(html, /(<meta\s+name="description"\s+content=")[^"]*"/, m.desc[0]);
  html = setAttr(html, /(<link rel="canonical" href=")[^"]*"/, url);
  html = setAttr(html, /(<meta property="og:title" content=")[^"]*"/, title);
  html = setAttr(html, /(<meta\s+property="og:description"\s+content=")[^"]*"/, m.desc[0]);
  html = setAttr(html, /(<meta property="og:url" content=")[^"]*"/, url);
  html = html.replace(
    '<link rel="canonical"',
    `<link rel="alternate" hreflang="fr" href="${url}" />\n    <link rel="alternate" hreflang="en" href="${url}?lang=en" />\n    <link rel="alternate" hreflang="x-default" href="${url}" />\n    <link rel="canonical"`
  );
  const refs = refsFor(m).filter(k => bibliography[k]);
  const body =
    `<article class="prerender"><p>${esc(chapter?.name[0] ?? '')} · ${index + 1} / ${modules.length}</p>` +
    `<h1>${esc(m.name[0])}</h1><p>${esc(m.desc[0])}</p><p>Niveau : ${esc((LEVELS[LEVEL_OF[m.id]] || LEVELS[2])[0])}</p>` +
    `<h2>Équations</h2>${m.math ? m.math.map(f => mathSource(f, 'fr')).join('') : equations(m.id)}` +
    `<h2>Hypothèses et limites</h2><p>${esc(m.theory[0])}</p>` +
    (refs.length
      ? `<h2>Références</h2><ul>${refs.map(k => `<li>${esc(bibliography[k])}</li>`).join('')}</ul>`
      : '') +
    `<p><a href="./">Toutes les expériences</a></p></article>`;
  return html.replace('<main id="app"></main>', `<main id="app">${body}</main>`);
}

export function indexPrerender(template, modules) {
  const list = chapters
    .map(c => {
      const ms = modules.filter(m => m.chapter === c.id);
      return ms.length
        ? `<h2>${esc(c.name[0])}</h2><ul>${ms.map(m => `<li><a href="${m.id}">${esc(m.name[0])}</a> — ${esc(m.desc[0])}</li>`).join('')}</ul>`
        : '';
    })
    .join('');
  return template.replace(
    '<main id="app"></main>',
    `<main id="app"><article class="prerender"><h1>Signal Lab — ${modules.length} expériences</h1>${list}</article></main>`
  );
}

export function sitemap(modules) {
  const urls = [
    '/',
    '/signal/',
    '/workbench/',
    '/academy/',
    ...modules.map(m => `/signal/${m.id}`)
  ];
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => `  <url><loc>${SITE}${u}</loc></url>\n`).join('') +
    '</urlset>\n'
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await rm('dist', { recursive: true, force: true });
  await cp('public', 'dist', { recursive: true });
  const modules = makeModules((a, b) => a).sort(
    (a, b) =>
      chapters.findIndex(c => c.id === a.chapter) - chapters.findIndex(c => c.id === b.chapter)
  );
  const template = await readFile('public/signal/index.html', 'utf8');
  const ids = new Set();
  for (const m of modules) {
    if (ids.has(m.id) || !/^[a-z0-9-]+$/.test(m.id))
      throw Error('build: invalid or duplicate id ' + m.id);
    ids.add(m.id);
    await writeFile(`dist/signal/${m.id}.html`, experimentPage(template, m, modules));
  }
  await writeFile('dist/signal/index.html', indexPrerender(template, modules));
  await writeFile('dist/sitemap.xml', sitemap(modules));
  console.log(`Static build: dist/ (${modules.length} experiment pages)`);
}
