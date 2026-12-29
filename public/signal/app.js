import { chartSummary, chartTable } from '../core/chart-data.js';
import { plot, plotSteps } from '../core/plot.js';
import { signalScene } from '../core/scene.js';
import { catalog as entries } from './catalog.js';
import { GROUPS } from './groups.js';
import { chapters } from './curriculum.js';
import {
  ordered,
  navHTML,
  chapterNavHTML,
  experimentHTML,
  metricsHTML,
  chartsHTML,
  viewKey,
  localize
} from './views.js';
const $ = id => document.getElementById(id);
// ?lang=en|fr in the URL (shareable, used by hreflang alternates) overrides the stored choice.
const urlLang = new URLSearchParams(location.search).get('lang');
let lang = ['fr', 'en'].includes(urlLang)
  ? urlLang
  : localStorage.getItem('signal-language') === 'en'
    ? 'en'
    : 'fr';
const tr = (a, b) => (lang === 'fr' ? a : b);
// Navigation, routing and counts use the light catalogue; only the group of the experiment shown
// is loaded (its models are compiled on demand, not all 82 at start-up).
const modules = ordered(entries);
const groups = new Map();
function loadModel(id) {
  const { group } = modules.find(m => m.id === id) || modules[0];
  if (!groups.has(group))
    groups.set(
      group,
      GROUPS[group]().then(build => new Map(build(tr).map(m => [m.id, m])))
    );
  return groups.get(group).then(map => map.get(id) || map.values().next().value);
}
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
const initialId = () => routeId() || 'fourier';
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
let active = await loadModel(initialId()),
  state = {},
  cursor = 0.43;
const defaults = () => Object.fromEntries(active.fields.map(f => [f.key, f.value]));
state = defaults();
const next = () => modules[(modules.findIndex(m => m.id === active.id) + 1) % modules.length];
const label = m => m.name[lang === 'fr' ? 0 : 1];
const hasCatalog = () => location.hash === '#programme';
const hasMethod = () => location.hash === '#methodologie';
/** French typography: decimal comma in displayed numbers (2.5 → 2,5); English keeps the point. */
const loc = v => localize(lang)(v);
/** Context of the pure templates (views.js). */
const view = () => ({
  lang,
  modules,
  active,
  state,
  cursor,
  navOpen,
  view: hasCatalog() ? 'catalog' : hasMethod() ? 'method' : 'experiment'
});
function navList(query = '') {
  $('chapter-nav').innerHTML = chapterNavHTML(view(), query);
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
// Writes only when the value differs: an identical write still dirties style and layout,
// which would cancel the benefit of hydrating a pre-rendered page.
const setText = (e, t) => e.textContent !== t && (e.textContent = t);
const setAttr = (e, k, x) => e.getAttribute(k) !== x && e.setAttribute(k, x);
const toggleAttr = (e, k, on) => e.hasAttribute(k) !== on && e.toggleAttribute(k, on);
function header() {
  document.documentElement.lang !== lang && (document.documentElement.lang = lang);
  // Shared site header: labels, language state and current section.
  for (const l of ['fr', 'en']) {
    $(l).classList.toggle('active', lang === l);
    setAttr($(l), 'aria-pressed', String(lang === l));
  }
  document.querySelectorAll('.sl-header [data-fr]').forEach(e => setText(e, e.dataset[lang]));
  document
    .querySelectorAll('[data-label-fr]')
    .forEach(e => setAttr(e, 'aria-label', e.dataset[lang === 'fr' ? 'labelFr' : 'labelEn']));
  toggleAttr($('top-experiments'), 'aria-current', hasCatalog());
  toggleAttr($('top-method'), 'aria-current', hasMethod());
}
function bindNav() {
  $('nav-toggle').onclick = () => {
    navOpen = !navOpen;
    $('nav-toggle').setAttribute('aria-expanded', String(navOpen));
    $('nav-toggle').lastElementChild.textContent = navOpen ? '−' : '+';
    $('nav-panel').classList.toggle('open', navOpen);
  };
  for (const a of $('chapter-nav').querySelectorAll('a.nav')) linkTo(a);
  $('find').oninput = e => navList(e.target.value);
}
function bindExperiment() {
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
}
/**
 * The build pre-renders every experiment page with exactly these templates (default state,
 * French). If the page still holds that view, it is hydrated: handlers are attached and the
 * canvases drawn, without rebuilding the DOM (no new style and layout work).
 */
function hydrate() {
  const app = $('app');
  if (
    hasCatalog() ||
    hasMethod() ||
    app.dataset.view !== viewKey(active.id, lang) ||
    !$('nav-toggle')
  )
    return false;
  delete app.dataset.view;
  header();
  setMeta(label(active), active.desc[lang === 'fr' ? 0 : 1], routeId());
  bindNav();
  bindExperiment();
  drawProgressively();
  return true;
}
/** Yield to the browser between pieces of work, so no single task blocks input for long. */
const yieldTask = () =>
  globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise(r => setTimeout(r, 0));
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
let generation = 0;
/**
 * First computation of a hydrated page in a Web Worker (the page stays responsive while a heavy
 * model runs cold). Falls back to the main thread if workers are unavailable or fail.
 */
function runOffThread() {
  const id = active.id,
    snapshot = { ...state },
    local = () => active.run(snapshot);
  if (typeof Worker === 'undefined') return Promise.resolve(local());
  return new Promise(resolve => {
    let worker;
    try {
      worker = new Worker(new URL('./run-worker.js', import.meta.url), { type: 'module' });
    } catch {
      return resolve(local());
    }
    const done = r => {
      worker.terminate();
      resolve(r);
    };
    const fallback = why => {
      console.warn('Signal Lab: worker unavailable, computing on the main thread:', why);
      done(local());
    };
    worker.onmessage = ({ data }) => (data.ok ? done(data.result) : fallback(data.error));
    worker.onerror = e => fallback(e.message || 'worker error');
    const { group } = modules.find(m => m.id === id);
    worker.postMessage({ group, id, state: snapshot, lang });
  });
}
/**
 * Draw the canvases of a hydrated page one per task. Text, metrics and data tables are already
 * in the page; any later update (slider, language, route) bumps `generation` and wins.
 */
async function drawProgressively() {
  const mine = ++generation,
    stale = () => mine !== generation;
  const r = await runOffThread();
  if (stale()) return;
  const canvases = r.plots.map((_, i) => $('chart-' + i)),
    sizes = canvases.map(c => [c.clientWidth, c.clientHeight]);
  for (const [i, p] of r.plots.entries()) {
    const steps = plotSteps(canvases[i], p.series, {
      ...p.opts,
      decimal: lang === 'fr' ? ',' : '.',
      size: sizes[i]
    });
    do {
      await yieldTask();
      if (stale()) return;
    } while (!steps.next().done);
    // The pre-rendered summary was computed at build time; floating-point noise (e.g. a minimum
    // of 1e-17 instead of 0) can differ between engines, so keep the one this browser computed.
    setAttr(canvases[i], 'aria-label', chartSummary(p, lang));
  }
  await yieldTask();
  if (stale()) return;
  drawScene();
  // Text alternatives: sampled data tables (the summaries are pre-rendered), inserted one
  // top-level element per task; the resulting DOM is the same as a single innerHTML.
  for (const [i, p] of r.plots.entries()) {
    const html = chartTable(p, lang),
      parts = html.match(/<table>[\s\S]*?<\/table>|<p>[\s\S]*?<\/p>/g) || [],
      box = $('chart-data-' + i);
    for (const part of parts.join('') === html ? parts : [html]) {
      await nextFrame(); // one part per frame: each layout pass stays small
      if (stale()) return;
      box.insertAdjacentHTML('beforeend', part);
    }
  }
  toggleAttr($('app'), 'data-drawn', true); // hydration complete (charts, scene and data tables)
}
function render() {
  stopMotion();
  header();
  $('nav').innerHTML = navHTML(view());
  bindNav();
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
  $('app').innerHTML = experimentHTML(view());
  bindExperiment();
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
  generation++; // cancels a progressive drawing still in flight
  const r = active.run(state);
  const v = view();
  $('metrics').innerHTML = metricsHTML(v, r.metrics);
  if ($('charts').children.length !== r.plots.length || !$('charts').querySelector('canvas'))
    $('charts').innerHTML = chartsHTML(v, r.plots);
  // Read every canvas size in one layout pass, then draw, then write the DOM: interleaving
  // reads and writes forced one synchronous layout per chart.
  const canvases = r.plots.map((_, i) => $('chart-' + i)),
    sizes = canvases.map(c => [c.clientWidth, c.clientHeight]);
  r.plots.forEach((p, i) =>
    plot(canvases[i], p.series, { ...p.opts, decimal: lang === 'fr' ? ',' : '.', size: sizes[i] })
  );
  drawScene();
  r.plots.forEach((p, i) => {
    // Text alternative: summary on the canvas, sampled values in a hidden table.
    canvases[i].setAttribute('aria-label', chartSummary(p, lang));
    $('chart-data-' + i).innerHTML = chartTable(p, lang);
  });
  toggleAttr($('app'), 'data-drawn', true); // charts, scene and data tables are up to date
}
let routing = 0;
async function route() {
  const mine = ++routing,
    model = await loadModel(initialId());
  if (mine !== routing) return; // a later navigation won
  active = model;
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
if (!hydrate()) render();
