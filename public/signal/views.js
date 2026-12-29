// Pure HTML templates of the lab page (no DOM access). Used by the browser (app.js) and by the
// static build (scripts/build.mjs), so a pre-rendered page is exactly what the app would render:
// the app then hydrates it (handlers, canvases) instead of rebuilding it.
//
// Context `v`: { lang, modules, active, state, cursor, navOpen, view } where `modules` holds
// catalogue entries or full models (id, chapter, icon, name), `active` is the full model shown,
// and view is 'experiment' | 'catalog' | 'method'.
import { VERSION } from '../core/version.js';
import { chartSummary } from '../core/chart-data.js';
import { LEVELS, LEVEL_OF, PREREQUISITES, refsFor } from './metadata.js';
import { bibliography } from './bibliography.js';
import { equations } from './equations.js';
import { mathSource } from './math-source.js';
import { chapters } from './curriculum.js';

export const translator = lang => (a, b) => (lang === 'fr' ? a : b);
/** French typography: decimal comma in displayed numbers (2.5 → 2,5); English keeps the point. */
export const localize = lang => v =>
  lang === 'fr' ? String(v).replace(/(\d)\.(\d)/g, '$1,$2') : String(v);
const label = (m, lang) => m.name[lang === 'fr' ? 0 : 1];
const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Modules in curriculum order (chapter order, then definition order). */
export const ordered = modules =>
  [...modules].sort(
    (a, b) =>
      chapters.findIndex(c => c.id === a.chapter) - chapters.findIndex(c => c.id === b.chapter)
  );

export function chapterNavHTML(v, query = '') {
  const { lang, modules, active } = v,
    inCatalog = v.view === 'catalog',
    match = m =>
      !query ||
      label(m, lang).toLocaleLowerCase().includes(query.toLocaleLowerCase()) ||
      m.id.includes(query.toLocaleLowerCase());
  return chapters
    .filter(c => modules.some(m => m.chapter === c.id))
    .map(c => {
      const ms = modules.filter(m => m.chapter === c.id && match(m));
      if (!ms.length) return '';
      return (
        '<details class="chapter-nav" ' +
        (query || ms.some(m => m.id === active.id) ? 'open' : '') +
        '><summary>' +
        c.name[lang === 'fr' ? 0 : 1] +
        ' <small>' +
        ms.length +
        '</small></summary>' +
        ms
          .map(
            m =>
              '<a class="nav ' +
              (m.id === active.id && !inCatalog ? 'active' : '') +
              '" href="' +
              m.id +
              '" data-id="' +
              m.id +
              '" ' +
              (m.id === active.id && !inCatalog ? 'aria-current="page"' : '') +
              '><span class="nav-icon">' +
              m.icon +
              '</span><span class="nav-copy"><b>' +
              label(m, lang) +
              '</b></span></a>'
          )
          .join('') +
        '</details>'
      );
    })
    .join('');
}

// On narrow screens the navigation is folded behind a toggle (hidden by CSS on desktop),
// so the experiment is visible first.
export function navHTML(v) {
  const tr = translator(v.lang),
    { navOpen, modules } = v;
  return (
    '<button id="nav-toggle" class="nav-toggle" type="button" aria-controls="nav-panel" aria-expanded="' +
    navOpen +
    '"><span>' +
    tr('Expériences et menus', 'Experiments and menus') +
    '</span><span aria-hidden="true">' +
    (navOpen ? '−' : '+') +
    '</span></button><div id="nav-panel" class="nav-panel' +
    (navOpen ? ' open' : '') +
    '"><a class="back" href="../">← ' +
    tr('Accueil Signal Lab', 'Signal Lab home') +
    '</a><a class="catalog-button" href="#programme">' +
    tr('Programme complet', 'Full curriculum') +
    ' <span>↗</span></a><a class="catalog-button" href="#methodologie">' +
    tr('Méthodologie', 'Methodology') +
    '</a><a class="catalog-button" href="../workbench/">' +
    tr('Atelier WAV / CSV', 'WAV / CSV Workbench') +
    ' ↗</a><label class="sr-only" for="find">' +
    tr('Rechercher une expérience', 'Find an experiment') +
    '</label><input id="find" class="find" type="search" placeholder="' +
    tr('Rechercher…', 'Search…') +
    '"><div id="chapter-nav">' +
    chapterNavHTML(v) +
    '</div><div class="nav-footer">Signal Lab<br><small>' +
    modules.length +
    ' ' +
    tr('expériences disponibles', 'experiments available') +
    ' · v' +
    VERSION +
    '</small><br><a class="source" href="https://github.com/madmax31000/engineering-labs">' +
    tr('Code source', 'Source code') +
    ' ↗</a></div></div>'
  );
}

/** Level and prerequisite links shown under the experiment description. */
export function pathwayHTML(v, m) {
  const tr = translator(v.lang),
    pre = (PREREQUISITES[m.id] || []).map(id => v.modules.find(x => x.id === id)).filter(Boolean);
  return (
    '<p class="pathway"><span>' +
    tr('Niveau', 'Level') +
    ' : ' +
    (LEVELS[LEVEL_OF[m.id]] || LEVELS[2])[v.lang === 'fr' ? 0 : 1] +
    '</span>' +
    (pre.length
      ? '<span>' +
        tr('Prérequis', 'Prerequisites') +
        ' : ' +
        pre
          .map(x => '<a href="' + x.id + '" data-id="' + x.id + '">' + label(x, v.lang) + '</a>')
          .join(', ') +
        '</span>'
      : '') +
    '</p>'
  );
}

export function referencesHTML(v, m) {
  const tr = translator(v.lang),
    refs = refsFor(m).filter(k => bibliography[k]);
  return refs.length
    ? '<h3>' +
        tr('Références', 'References') +
        '</h3><ul class="references">' +
        refs.map(k => '<li>' + bibliography[k] + '</li>').join('') +
        '</ul>'
    : '';
}

export const MOTION = ['fourier', 'epicycles', 'phasor', 'convolution'];

export function metricsHTML(v, metrics) {
  const loc = localize(v.lang);
  return metrics
    .map(
      ([k, x]) => '<div class="metric"><span>' + k + '</span><strong>' + loc(x) + '</strong></div>'
    )
    .join('');
}

/**
 * Chart cards; with `withData` (pre-render), each canvas carries its text summary. The sampled data
 * tables are added by the app after hydration, one per task (they are large for some charts).
 */
export function chartsHTML(v, plots, withData = false) {
  return plots
    .map(
      (p, i) =>
        '<article class="chart-card"><div class="chart-head"><h2>' +
        p.title +
        '</h2><span>' +
        p.legend +
        '</span></div><canvas id="chart-' +
        i +
        '" role="img"' +
        (withData ? ' aria-label="' + attr(chartSummary(p, v.lang)) + '"' : '') +
        '></canvas><div class="sr-only" id="chart-data-' +
        i +
        '"></div></article>'
    )
    .join('');
}

/** The experiment view. `result` (active.run(state)) pre-renders metrics and chart cards. */
export function experimentHTML(v, result) {
  const tr = translator(v.lang),
    loc = localize(v.lang),
    { lang, modules, active, state, cursor } = v;
  return (
    '<div class="lab-intro"><div class="intro-text"><a class="mobile-back" href="../">← ' +
    tr('Accueil Signal Lab', 'Signal Lab home') +
    '</a><h1>' +
    active.name[lang === 'fr' ? 0 : 1] +
    '</h1><p class="intro">' +
    active.desc[lang === 'fr' ? 0 : 1] +
    '</p>' +
    pathwayHTML(v, active) +
    '</div><div class="lab-progress">' +
    String(modules.findIndex(m => m.id === active.id) + 1).padStart(2, '0') +
    ' <span>/ ' +
    modules.length +
    '</span></div></div><div class="workspace"><section class="experiment"><div class="instrument-top"><span><i class="live-dot"></i> ' +
    tr('Simulation en direct', 'Live simulation') +
    '</span><span class="code-label">DSP / ' +
    active.id.toUpperCase() +
    '</span></div><div id="metrics" class="metrics">' +
    (result ? metricsHTML(v, result.metrics) : '') +
    '</div>' +
    (active.id === 'fourier'
      ? '<div class="scene-wrap"><div class="chart-head"><h2>' +
        tr('Décomposition du signal', 'Signal decomposition') +
        '</h2><span>' +
        tr('Plan temporel décomposé', 'Separated time-domain planes') +
        '</span></div><canvas id="scene" role="img" aria-label="' +
        tr('Signal composite et ses deux composantes', 'Composite signal and its two components') +
        '"></canvas><div class="cursor-control"><label for="cursor">' +
        tr('Curseur temporel', 'Time cursor') +
        '</label><input id="cursor" type="range" min="0" max="1" step=".001" value="' +
        cursor +
        '"><output id="cursor-out">' +
        loc((cursor * 160).toFixed(1)) +
        ' ms</output></div></div>'
      : '') +
    '<div id="charts">' +
    (result ? chartsHTML(v, result.plots, true) : '') +
    '</div></section><div class="controls"><div class="control-head"><h2>' +
    tr('Paramètres', 'Parameters') +
    '</h2><button class="reset" id="reset" aria-label="' +
    tr('Réinitialiser', 'Reset parameters') +
    '">↺</button></div><div class="fields">' +
    active.fields
      .map(
        f =>
          '<div class="field"><label for="p-' +
          f.key +
          '">' +
          tr(f.fr, f.en) +
          (f.options
            ? ''
            : '<output id="v-' + f.key + '">' + loc(state[f.key]) + ' ' + f.unit + '</output>') +
          '</label>' +
          (f.options
            ? '<select id="p-' +
              f.key +
              '">' +
              f.options
                .map(o => {
                  const x = Array.isArray(o) ? o[0] : o;
                  return (
                    '<option value="' +
                    x +
                    '" ' +
                    (String(x) === String(state[f.key]) ? 'selected' : '') +
                    '>' +
                    (Array.isArray(o) ? tr(o[1], o[2]) : o) +
                    '</option>'
                  );
                })
                .join('') +
              '</select>'
            : '<input id="p-' +
              f.key +
              '" type="range" min="' +
              f.min +
              '" max="' +
              f.max +
              '" step="' +
              f.step +
              '" value="' +
              state[f.key] +
              '"><div class="range-ends"><span>' +
              f.min +
              ' ' +
              f.unit +
              '</span><span>' +
              f.max +
              ' ' +
              f.unit +
              '</span></div>') +
          '</div>'
      )
      .join('') +
    '</div><button id="next" class="next">' +
    tr('Expérience suivante', 'Next experiment') +
    ' <span>→</span></button>' +
    (MOTION.includes(active.id)
      ? '<button id="play-model" type="button" class="play-model" aria-pressed="false">▶ ' +
        tr('Animer', 'Play') +
        '</button>'
      : '') +
    '</div><article class="math-panel"><div><h2>' +
    tr('Modèle mathématique', 'Mathematical model') +
    // Focusable region: long equations scroll horizontally and must be reachable by keyboard.
    '</h2><div class="equation-sheet" tabindex="0" role="region" aria-label="' +
    tr('Équations', 'Equations') +
    '">' +
    (active.math ? active.math.map(f => mathSource(f, lang)).join('') : equations(active.id)) +
    '</div></div><div><h2>' +
    tr('Interprétation et limites', 'Interpretation and limitations') +
    '</h2><p class="note">' +
    active.theory[lang === 'fr' ? 0 : 1] +
    '</p>' +
    referencesHTML(v, active) +
    '</div></article></div><footer class="footer">Signal Lab · ' +
    tr('Simulation locale, sans collecte de données', 'Local simulation, no data collection') +
    ' · v' +
    VERSION +
    '</footer>'
  );
}

/** Key identifying a pre-rendered experiment view (hydration is allowed only if it matches). */
export const viewKey = (id, lang) => id + ':' + lang;
