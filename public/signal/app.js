import { chartSummary, chartTable } from '../core/chart-data.js';
import { VERSION } from '../core/version.js';
import { LEVELS, LEVEL_OF, PREREQUISITES, refsFor } from './metadata.js';
import { bibliography } from './bibliography.js';
import { plot } from '../core/plot.js';
import { signalScene } from '../core/scene.js';
import { makeModules } from './experiments.js';
import { equations } from './equations.js';
import { mathSource } from './math-source.js';
import { chapters } from './curriculum.js';
const $ = id => document.getElementById(id);
// ?lang=en|fr in the URL (shareable, used by hreflang alternates) overrides the stored choice.
const urlLang = new URLSearchParams(location.search).get('lang');
let lang = ['fr', 'en'].includes(urlLang)
  ? urlLang
  : localStorage.getItem('signal-language') === 'en'
    ? 'en'
    : 'fr';
const tr = (a, b) => (lang === 'fr' ? a : b);
const modules = makeModules(tr).sort(
  (a, b) =>
    chapters.findIndex(c => c.id === a.chapter) - chapters.findIndex(c => c.id === b.chapter)
);
// Routing: every experiment has its own URL /signal/<id> (static page generated at build).
// Legacy links /signal/#<id> are rewritten to that URL without reloading.
const isModule = id => modules.some(m => m.id === id);
function routeId() {
  const hash = location.hash.slice(1);
  if (isModule(hash)) return hash;
  const segment = location.pathname.replace(/\/+$/, '').split('/').pop();
  return isModule(segment) ? segment : null;
}
function canonicalize() {
  const hash = location.hash.slice(1);
  if (isModule(hash))
    history.replaceState(null, '', new URL(hash + location.search, location.href));
}
canonicalize();
const initial = () =>
  modules.find(m => m.id === routeId()) || modules.find(m => m.id === 'fourier');
let navOpen = false;
function go(id) {
  navOpen = false;
  history.pushState(null, '', new URL(id + location.search, location.href));
  route();
}
// Plain left clicks on internal experiment links stay in the page; others behave as links.
function linkTo(a) {
  a.onclick = e => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(a.dataset.id);
  };
}
let active = initial(),
  state = {},
  cursor = 0.43;
const defaults = () => Object.fromEntries(active.fields.map(f => [f.key, f.value]));
state = defaults();
const next = () => modules[(modules.indexOf(active) + 1) % modules.length];
const label = m => m.name[lang === 'fr' ? 0 : 1];
const hasCatalog = () => location.hash === '#programme';
const hasMethod = () => location.hash === '#methodologie';
/** French typography: decimal comma in displayed numbers (2.5 → 2,5); English keeps the point. */
const loc = v => (lang === 'fr' ? String(v).replace(/(\d)\.(\d)/g, '$1,$2') : String(v));
function navList(query = '') {
  const match = m =>
    !query ||
    label(m).toLocaleLowerCase().includes(query.toLocaleLowerCase()) ||
    m.id.includes(query.toLocaleLowerCase());
  $('chapter-nav').innerHTML = chapters
    .filter(c => modules.some(m => m.chapter === c.id))
    .map(c => {
      const ms = modules.filter(m => m.chapter === c.id && match(m));
      if (!ms.length) return '';
      return (
        '<details class="chapter-nav" ' +
        (query || ms.some(m => m === active) ? 'open' : '') +
        '><summary>' +
        c.name[lang === 'fr' ? 0 : 1] +
        ' <small>' +
        ms.length +
        '</small></summary>' +
        ms
          .map(
            m =>
              '<a class="nav ' +
              (m === active && !hasCatalog() ? 'active' : '') +
              '" href="' +
              m.id +
              '" data-id="' +
              m.id +
              '" ' +
              (m === active && !hasCatalog() ? 'aria-current="page"' : '') +
              '><span class="nav-icon">' +
              m.icon +
              '</span><span class="nav-copy"><b>' +
              label(m) +
              '</b></span></a>'
          )
          .join('') +
        '</details>'
      );
    })
    .join('');
  for (const a of $('chapter-nav').querySelectorAll('a.nav')) linkTo(a);
}
function catalog() {
  return (
    '<div class="lab-intro"><div class="intro-text"><h1>' +
    tr('Programme du Signal Lab', 'Signal Lab curriculum') +
    '</h1><p class="intro">' +
    tr(
      'Progression du niveau fondamental au niveau ingénieur. Les ' +
        modules.length +
        ' modèles sont accessibles par chapitre.',
      'From fundamentals to engineering level. All ' +
        modules.length +
        ' models are accessible by chapter.'
    ) +
    '</p></div></div><div class="catalog-grid">' +
    chapters
      .filter(c => modules.some(m => m.chapter === c.id))
      .map(c => {
        const ms = modules.filter(m => m.chapter === c.id);
        return (
          '<article class="catalog-chapter"><h2>' +
          c.name[lang === 'fr' ? 0 : 1] +
          '</h2><p class="catalog-count">' +
          ms.length +
          ' ' +
          tr('disponible(s)', 'available') +
          '</p>' +
          ms
            .map(
              m =>
                '<a class="catalog-link" href="' +
                m.id +
                '" data-id="' +
                m.id +
                '"><span>' +
                label(m) +
                '</span><span>↗</span></a>'
            )
            .join('') +
          '' +
          '</article>'
        );
      })
      .join('') +
    '</div><footer class="footer">Signal Lab · ' +
    modules.length +
    ' ' +
    tr('expériences disponibles', 'experiments available') +
    ' · ' +
    modules.length +
    tr(' expériences interactives', ' interactive experiments') +
    '</footer>'
  );
}
/** Fill the methodology summary from the published evidence, so the page cannot drift from it. */
async function loadEvidence() {
  const box = $('validation-numbers'),
    levels = $('validation-levels');
  try {
    const v = await (await fetch('./validation.json', { cache: 'no-cache' })).json(),
      n = x => x.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US'),
      cell = (value, label) => {
        const div = document.createElement('div'),
          strong = document.createElement('strong'),
          span = document.createElement('span');
        strong.textContent = value;
        span.textContent = label;
        div.append(strong, span);
        return div;
      };
    if (!box || !levels) return;
    box.replaceChildren(
      cell(v.passed_models + '/' + v.total_models, tr('modèles contrôlés', 'models checked')),
      cell(v.passed_cases + '/' + v.total_cases, tr('scénarios réussis', 'passing scenarios')),
      cell(
        n(v.points_checked),
        tr('valeurs numériques comparées', 'numerical observations compared')
      )
    );
    const names = {
      'L1-external-library': tr('L1 · bibliothèque externe', 'L1 · external library'),
      'L2-analytic-independent': tr('L2 · analytique indépendant', 'L2 · independent analytic'),
      'L3-reimplementation': tr('L3 · réimplémentation', 'L3 · re-implementation'),
      'L4-property': tr('L4 · propriété seule', 'L4 · property only')
    };
    const table = document.createElement('table');
    table.className = 'level-table';
    const head = table.createTHead().insertRow();
    for (const h of [
      tr('Niveau de preuve le plus fort', 'Strongest evidence level'),
      tr('Modèles', 'Models'),
      tr('Contrôles', 'Checks')
    ]) {
      const th = document.createElement('th');
      th.textContent = h;
      head.append(th);
    }
    const body = table.createTBody();
    for (const [key, label] of Object.entries(names)) {
      const row = body.insertRow();
      row.insertCell().textContent = label;
      row.insertCell().textContent = (v.models_by_strongest_level?.[key] || []).length;
      row.insertCell().textContent = n(v.checks_by_level?.[key] || 0);
      row.title = (v.models_by_strongest_level?.[key] || []).join(', ');
    }
    levels.replaceChildren(table);
  } catch {
    if (box)
      box.textContent = tr('Preuve indisponible hors ligne.', 'Evidence unavailable offline.');
  }
}
function methodology() {
  return (
    '<div class="lab-intro"><div class="intro-text"><h1>' +
    tr('Méthodologie scientifique', 'Scientific methodology') +
    '</h1><p class="intro">' +
    tr(
      'Le calcul scientifique est vérifiable et reproductible.',
      'Scientific calculations are verifiable and reproducible.'
    ) +
    '</p></div></div><article class="validation-summary"><h2>' +
    tr('Vérification numérique', 'Numerical verification') +
    '</h2><div class="validation-numbers" id="validation-numbers" aria-live="polite"><div><strong>…</strong><span>' +
    tr('chargement de la preuve', 'loading evidence') +
    '</span></div></div><div id="validation-levels"></div><p>' +
    tr(
      'Chiffres lus dans le fichier de preuve publié, généré par scripts/validate-science.py et vérifié à chaque modification par l’intégration continue. Chaque contrôle porte un niveau : L1 bibliothèque externe (NumPy/SciPy), L2 résultat analytique indépendant (forme close, quadrature, théorie), L3 réimplémentation indépendante du même algorithme (détecte les erreurs de codage, pas les erreurs de modèle), L4 propriété seule. Toutes les valeurs d’options proposées dans l’interface sont couvertes.',
      'Figures read from the published evidence file, generated by scripts/validate-science.py and verified by continuous integration on every change. Each check carries a level: L1 external library (NumPy/SciPy), L2 independent analytic result (closed form, quadrature, theory), L3 independent re-implementation of the same algorithm (detects coding errors, not modelling errors), L4 property only. Every option value offered by the interface is covered.'
    ) +
    '</p><a class="evidence-link" href="./validation.json">' +
    tr('Consulter les résultats numériques (JSON) ↗', 'View numerical results (JSON) ↗') +
    '</a></article><article class="math-panel"><div><h2>' +
    tr('Références scientifiques', 'Scientific references') +
    '</h2><p class="note"><a href="https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/">MIT OpenCourseWare — Signals and Systems ↗</a><br><a href="https://www.dspguide.com/">Steven W. Smith — DSP Guide ↗</a><br><a href="https://docs.scipy.org/doc/scipy/reference/signal.html">SciPy — Signal processing ↗</a></p></div><div><h2>' +
    tr('Périmètre et limites', 'Scope and limitations') +
    '</h2><p class="note">' +
    tr(
      'Les comparaisons portent sur des observables sélectionnées, pas sur tous les paramètres possibles. Les simulations sont des modèles pédagogiques idéalisés, sans mesure instrumentale ni revue par un expert indépendant.',
      'Comparisons cover selected observables, not every possible parameter. Simulations are idealized educational models without instrument calibration or independent expert review.'
    ) +
    '</p></div></article>'
  );
}
let playFrame = 0,
  playPrevious = 0,
  playing = false,
  playValue = 0;
function stopMotion() {
  if (playFrame) cancelAnimationFrame(playFrame);
  playFrame = 0;
  playPrevious = 0;
  playing = false;
}
function motionButton() {
  return ['fourier', 'epicycles', 'phasor', 'convolution'].includes(active.id)
    ? '<button id="play-model" type="button" class="play-model" aria-pressed="false">▶ ' +
        tr('Animer', 'Play') +
        '</button>'
    : '';
}
function toggleMotion() {
  if (playing) {
    stopMotion();
    $('play-model').textContent = '▶ ' + tr('Animer', 'Play');
    $('play-model').setAttribute('aria-pressed', 'false');
    return;
  }
  playing = true;
  $('play-model').textContent = 'Ⅱ ' + tr('Pause', 'Pause');
  $('play-model').setAttribute('aria-pressed', 'true');
  playValue =
    active.id === 'fourier' ? cursor : active.id === 'convolution' ? state.k : state.phase;
  const f = active.fields.find(v => v.key === (active.id === 'convolution' ? 'k' : 'phase'));
  const step = t => {
    if (!playing) return;
    const dt = playPrevious ? Math.min(50, t - playPrevious) : 0;
    playPrevious = t;
    if (active.id === 'fourier') {
      cursor = (cursor + dt / 5000) % 1;
      $('cursor').value = cursor;
      $('cursor-out').value = loc((cursor * 160).toFixed(1)) + ' ms';
      drawScene();
    } else {
      playValue += dt * (active.id === 'convolution' ? 0.008 : 0.065);
      if (playValue > f.max) playValue = f.min;
      const value = Math.round(playValue / f.step) * f.step;
      if (state[f.key] !== value) {
        state[f.key] = value;
        $('p-' + f.key).value = value;
        $('v-' + f.key).textContent = loc(value) + ' ' + f.unit;
        update();
      }
    }
    playFrame = requestAnimationFrame(step);
  };
  playFrame = requestAnimationFrame(step);
}
/** Keep title, description and canonical URL in step with the displayed view. */
function setMeta(title, description, id) {
  document.title = title + ' — Signal Lab';
  if (description)
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical && id) canonical.href = canonical.href.replace(/\/signal\/.*$/, '/signal/' + id);
}
/** Level and prerequisite links shown under the experiment description. */
function pathway(m) {
  const pre = (PREREQUISITES[m.id] || []).map(id => modules.find(x => x.id === id)).filter(Boolean);
  return (
    '<p class="pathway"><span>' +
    tr('Niveau', 'Level') +
    ' : ' +
    (LEVELS[LEVEL_OF[m.id]] || LEVELS[2])[lang === 'fr' ? 0 : 1] +
    '</span>' +
    (pre.length
      ? '<span>' +
        tr('Prérequis', 'Prerequisites') +
        ' : ' +
        pre
          .map(x => '<a href="' + x.id + '" data-id="' + x.id + '">' + label(x) + '</a>')
          .join(', ') +
        '</span>'
      : '') +
    '</p>'
  );
}
function references(m) {
  const refs = refsFor(m).filter(k => bibliography[k]);
  return refs.length
    ? '<h3>' +
        tr('Références', 'References') +
        '</h3><ul class="references">' +
        refs.map(k => '<li>' + bibliography[k] + '</li>').join('') +
        '</ul>'
    : '';
}
function render() {
  stopMotion();
  document.documentElement.lang = lang;
  // Shared site header: labels, language state and current section.
  for (const l of ['fr', 'en']) {
    $(l).classList.toggle('active', lang === l);
    $(l).setAttribute('aria-pressed', String(lang === l));
  }
  document.querySelectorAll('.sl-header [data-fr]').forEach(e => (e.textContent = e.dataset[lang]));
  $('top-experiments').toggleAttribute('aria-current', hasCatalog());
  $('top-method').toggleAttribute('aria-current', hasMethod());
  // On narrow screens the navigation is folded behind a toggle (hidden by CSS on desktop),
  // so the experiment is visible first.
  $('nav').innerHTML =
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
    '"><div id="chapter-nav"></div><div class="nav-footer">Signal Lab<br><small>' +
    modules.length +
    ' ' +
    tr('expériences disponibles', 'experiments available') +
    ' · v' +
    VERSION +
    '</small><br><a class="source" href="https://github.com/madmax31000/engineering-labs">' +
    tr('Code source', 'Source code') +
    ' ↗</a></div></div>';
  $('nav-toggle').onclick = () => {
    navOpen = !navOpen;
    $('nav-toggle').setAttribute('aria-expanded', String(navOpen));
    $('nav-toggle').lastElementChild.textContent = navOpen ? '−' : '+';
    $('nav-panel').classList.toggle('open', navOpen);
  };
  navList();
  $('find').oninput = e => navList(e.target.value);
  if (hasCatalog()) {
    $('app').innerHTML = catalog();
    for (const a of $('app').querySelectorAll('a.catalog-link')) linkTo(a);
    setMeta(tr('Programme', 'Curriculum'));
    return;
  }
  if (hasMethod()) {
    $('app').innerHTML = methodology();
    loadEvidence();
    setMeta(tr('Méthodologie', 'Methodology'));
    return;
  }
  setMeta(label(active), active.desc[lang === 'fr' ? 0 : 1], routeId());
  $('app').innerHTML =
    '<div class="lab-intro"><div class="intro-text"><a class="mobile-back" href="../">← ' +
    tr('Accueil Signal Lab', 'Signal Lab home') +
    '</a><h1>' +
    active.name[lang === 'fr' ? 0 : 1] +
    '</h1><p class="intro">' +
    active.desc[lang === 'fr' ? 0 : 1] +
    '</p>' +
    pathway(active) +
    '</div><div class="lab-progress">' +
    String(modules.indexOf(active) + 1).padStart(2, '0') +
    ' <span>/ ' +
    modules.length +
    '</span></div></div><div class="workspace"><section class="experiment"><div class="instrument-top"><span><i class="live-dot"></i> ' +
    tr('Simulation en direct', 'Live simulation') +
    '</span><span class="code-label">DSP / ' +
    active.id.toUpperCase() +
    '</span></div><div id="metrics" class="metrics"></div>' +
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
    '<div id="charts"></div></section><div class="controls"><div class="control-head"><h2>' +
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
                  const v = Array.isArray(o) ? o[0] : o;
                  return (
                    '<option value="' +
                    v +
                    '" ' +
                    (String(v) === String(state[f.key]) ? 'selected' : '') +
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
    motionButton() +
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
    references(active) +
    '</div></article></div><footer class="footer">Signal Lab · ' +
    tr('Simulation locale, sans collecte de données', 'Local simulation, no data collection') +
    ' · v' +
    VERSION +
    '</footer>';
  for (const a of $('app').querySelectorAll('.pathway a')) linkTo(a);
  for (const f of active.fields) {
    $('p-' + f.key).addEventListener('input', e => {
      state[f.key] = f.options ? e.target.value : +e.target.value;
      if (!f.options) $('v-' + f.key).textContent = loc(state[f.key]) + ' ' + f.unit;
      scheduleUpdate();
    });
  }
  $('reset').onclick = () => {
    state = defaults();
    cursor = 0.43;
    render();
  };
  $('next').onclick = () => go(next().id);
  if ($('play-model')) $('play-model').onclick = toggleMotion;
  if ($('cursor'))
    $('cursor').oninput = e => {
      cursor = +e.target.value;
      $('cursor-out').value = loc((cursor * 160).toFixed(1)) + ' ms';
      drawScene();
    };
  update();
}
function drawScene() {
  if ($('scene'))
    signalScene($('scene'), { f1: state.f1, f2: state.f2, amp: state.amp, cursor, lang });
}
let pendingFrame = 0;
function scheduleUpdate() {
  if (!pendingFrame)
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      update();
    });
}
function update() {
  if (hasCatalog() || hasMethod() || !$('charts')) return;
  const r = active.run(state);
  $('metrics').innerHTML = r.metrics
    .map(
      ([k, v]) => '<div class="metric"><span>' + k + '</span><strong>' + loc(v) + '</strong></div>'
    )
    .join('');
  if ($('charts').children.length !== r.plots.length || !$('charts').querySelector('canvas')) {
    $('charts').innerHTML = r.plots
      .map(
        (p, i) =>
          '<article class="chart-card"><div class="chart-head"><h2>' +
          p.title +
          '</h2><span>' +
          p.legend +
          '</span></div><canvas id="chart-' +
          i +
          '" role="img"></canvas><div class="sr-only" id="chart-data-' +
          i +
          '"></div></article>'
      )
      .join('');
  }
  // Read every canvas size in one layout pass, then draw, then write the DOM: interleaving
  // reads and writes forced one synchronous layout per chart.
  const canvases = r.plots.map((_, i) => $('chart-' + i)),
    sizes = canvases.map(c => [c.clientWidth, c.clientHeight]);
  r.plots.forEach((p, i) =>
    plot(canvases[i], p.series, { ...p.opts, decimal: lang === 'fr' ? ',' : '.', size: sizes[i] })
  );
  r.plots.forEach((p, i) => {
    // Text alternative: summary on the canvas, sampled values in a hidden table.
    canvases[i].setAttribute('aria-label', chartSummary(p, lang));
    $('chart-data-' + i).innerHTML = chartTable(p, lang);
  });
  drawScene();
}
function route() {
  active = initial();
  state = defaults();
  cursor = 0.43;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
window.addEventListener('hashchange', () => {
  canonicalize();
  route();
});
window.addEventListener('popstate', route);
window.addEventListener('resize', () => requestAnimationFrame(update));
for (const l of ['fr', 'en'])
  $(l).onclick = () => {
    lang = l;
    localStorage.setItem('signal-language', l);
    render();
  };
render();
