// Static build: copies public/ to dist/ and generates one indexable page per
// experiment (dist/signal/<id>.html, served as /signal/<id> with cleanUrls),
// with its own title, description, canonical URL and pre-rendered content.
import { cp, rm, readFile, writeFile } from 'node:fs/promises';
import { quizHTML, scoreText } from '../public/academy/quiz.js';
import { makeModules } from '../public/signal/experiments.js';
import { navHTML, experimentHTML, viewKey, ordered } from '../public/signal/views.js';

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
    title = `${m.name[0]} — Signal Lab`;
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
  return prerender(html, m, modules);
}

/**
 * Full pre-render with the app's own templates (default state, French): the page is complete
 * without JavaScript, and the app hydrates it instead of rebuilding it (see app.js hydrate()).
 */
function prerender(html, m, modules) {
  const state = Object.fromEntries(m.fields.map(f => [f.key, f.value])),
    v = { lang: 'fr', modules, active: m, state, cursor: 0.43, navOpen: false, view: 'experiment' },
    nav = html.match(/<aside\s+id="nav"([^>]*)><\/aside>/),
    app = '<main id="app"></main>';
  if (!nav || !html.includes(app)) throw Error('build: page template changed');
  return html
    .replace(nav[0], `<aside id="nav" ${nav[1].trim().replace(/\s+/g, ' ')}>${navHTML(v)}</aside>`)
    .replace(
      app,
      `<main id="app" data-view="${viewKey(m.id, 'fr')}">${experimentHTML(v, m.run(state))}</main>`
    );
}

/**
 * /signal/ keeps its own title, description and canonical URL, and pre-renders what the app shows
 * there: the default experiment, hydrated like the other pages. Its navigation links every
 * experiment (crawlable without JavaScript).
 */
export const DEFAULT_EXPERIMENT = 'fourier';
export function indexPrerender(template, modules) {
  return prerender(
    template,
    modules.find(m => m.id === DEFAULT_EXPERIMENT),
    modules
  );
}

export function academyPage(template) {
  const lessons = '<div id="lessons"></div>',
    score = '<strong id="score"></strong>';
  if (!template.includes(lessons) || !template.includes(score))
    throw Error('Missing academy quiz slots');
  return template
    .replace(score, () => '<strong id="score">' + scoreText(0, 'fr') + '</strong>')
    .replace(lessons, () => '<div id="lessons" data-lang="fr">' + quizHTML('fr') + '</div>');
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
  await writeFile(
    'dist/academy/index.html',
    academyPage(await readFile('public/academy/index.html', 'utf8'))
  );
  const modules = ordered(makeModules((a, b) => a));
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
