import { plot } from '../core/plot.js';
import { signalScene } from '../core/scene.js';
import { makeModules } from './experiments.js';
import { equations } from './equations.js';
import { mathSource } from './math-source.js';
import { chapters } from './curriculum.js';
const $ = id => document.getElementById(id);
let lang = localStorage.getItem('signal-language') === 'en' ? 'en' : 'fr';
const tr = (a, b) => (lang === 'fr' ? a : b);
const modules = makeModules(tr).sort(
  (a, b) =>
    chapters.findIndex(c => c.id === a.chapter) - chapters.findIndex(c => c.id === b.chapter)
);
const initial = () =>
  modules.find(m => m.id === location.hash.slice(1)) || modules.find(m => m.id === 'fourier');
let active = initial(),
  state = {},
  cursor = 0.43;
const defaults = () => Object.fromEntries(active.fields.map(f => [f.key, f.value]));
state = defaults();
const next = () => modules[(modules.indexOf(active) + 1) % modules.length];
const label = m => m.name[lang === 'fr' ? 0 : 1];
const hasCatalog = () => location.hash === '#programme';
const hasMethod = () => location.hash === '#methodologie';
function navList(query = '') {
  const match = m =>
    !query ||
    label(m).toLocaleLowerCase().includes(query.toLocaleLowerCase()) ||
    m.id.includes(query.toLocaleLowerCase());
  $('chapter-nav').innerHTML = chapters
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
              '<button class="nav ' +
              (m === active && !hasCatalog() ? 'active' : '') +
              '" data-id="' +
              m.id +
              '" ' +
              (m === active && !hasCatalog() ? 'aria-current="page"' : '') +
              '><span class="nav-icon">' +
              m.icon +
              '</span><span class="nav-copy"><b>' +
              label(m) +
              '</b></span></button>'
          )
          .join('') +
        '</details>'
      );
    })
    .join('');
  for (const b of $('chapter-nav').querySelectorAll('button'))
    b.onclick = () => (location.hash = b.dataset.id);
}
function catalog() {
  return (
    '<div class="lab-intro"><div class="intro-text"><h1>' +
    tr('Programme du Signal Lab', 'Signal Lab curriculum') +
    '</h1><p class="intro">' +
    tr(
      'Progression du niveau fondamental au niveau ingénieur. Les 70 modèles sont accessibles par chapitre.',
      'From fundamentals to engineering level. All 70 models are accessible by chapter.'
    ) +
    '</p></div></div><div class="catalog-grid">' +
    chapters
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
                '<a class="catalog-link" href="#' +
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
    tr('70 expériences interactives', '70 interactive experiments') +
    '</footer>'
  );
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
    '</h2><div class="validation-numbers"><div><strong>70/70</strong><span>' +
    tr('modèles contrôlés', 'models checked') +
    '</span></div><div><strong>112/112</strong><span>' +
    tr('scénarios réussis', 'passing scenarios') +
    '</span></div><div><strong>50 207</strong><span>' +
    tr('valeurs numériques comparées', 'numerical observations compared') +
    '</span></div></div><p>' +
    tr(
      'Références : NumPy FFT, SciPy (filtrage, corrélation, STFT, Welch et autres fonctions) et résultats analytiques. Cas nominaux et 42 scénarios supplémentaires. Les erreurs et tolérances sont disponibles pour chaque cas.',
      'References: NumPy FFT, SciPy (filtering, correlation, STFT, Welch and other functions), and analytical results. Nominal cases and 42 additional scenarios. Errors and tolerances are available for each case.'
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
      $('cursor-out').value = (cursor * 160).toFixed(1) + ' ms';
      drawScene();
    } else {
      playValue += dt * (active.id === 'convolution' ? 0.008 : 0.065);
      if (playValue > f.max) playValue = f.min;
      const value = Math.round(playValue / f.step) * f.step;
      if (state[f.key] !== value) {
        state[f.key] = value;
        $('p-' + f.key).value = value;
        $('v-' + f.key).textContent = value + ' ' + f.unit;
        update();
      }
    }
    playFrame = requestAnimationFrame(step);
  };
  playFrame = requestAnimationFrame(step);
}
function render() {
  stopMotion();
  document.documentElement.lang = lang;
  $('fr').classList.toggle('active', lang === 'fr');
  $('en').classList.toggle('active', lang === 'en');
  $('nav').innerHTML =
    '<a class="back" href="../">← ' +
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
    ' · v1.2.0</small></div>';
  navList();
  $('find').oninput = e => navList(e.target.value);
  if (hasCatalog()) {
    $('app').innerHTML = catalog();
    return;
  }
  if (hasMethod()) {
    $('app').innerHTML = methodology();
    return;
  }
  $('app').innerHTML =
    '<div class="lab-intro"><div class="intro-text"><a class="mobile-back" href="../">← ' +
    tr('Accueil Signal Lab', 'Signal Lab home') +
    '</a><h1>' +
    active.name[lang === 'fr' ? 0 : 1] +
    '</h1><p class="intro">' +
    active.desc[lang === 'fr' ? 0 : 1] +
    '</p></div><div class="lab-progress">' +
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
        (cursor * 160).toFixed(1) +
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
            : '<output id="v-' + f.key + '">' + state[f.key] + ' ' + f.unit + '</output>') +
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
    '</h2><div class="equation-sheet">' +
    (active.math ? active.math.map(mathSource).join('') : equations(active.id)) +
    '</div></div><div><h2>' +
    tr('Interprétation et limites', 'Interpretation and limitations') +
    '</h2><p class="note">' +
    active.theory[lang === 'fr' ? 0 : 1] +
    '</p></div></article></div><footer class="footer">Signal Lab · ' +
    tr('Simulation locale, sans collecte de données', 'Local simulation, no data collection') +
    ' · v1.2.0</footer>';
  for (const f of active.fields) {
    $('p-' + f.key).addEventListener('input', e => {
      state[f.key] = f.options ? e.target.value : +e.target.value;
      if (!f.options) $('v-' + f.key).textContent = state[f.key] + ' ' + f.unit;
      scheduleUpdate();
    });
  }
  $('reset').onclick = () => {
    state = defaults();
    cursor = 0.43;
    render();
  };
  $('next').onclick = () => (location.hash = next().id);
  if ($('play-model')) $('play-model').onclick = toggleMotion;
  if ($('cursor'))
    $('cursor').oninput = e => {
      cursor = +e.target.value;
      $('cursor-out').value = (cursor * 160).toFixed(1) + ' ms';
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
    .map(([k, v]) => '<div class="metric"><span>' + k + '</span><strong>' + v + '</strong></div>')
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
          '" role="img" aria-label="' +
          p.title +
          '"></canvas></article>'
      )
      .join('');
  }
  r.plots.forEach((p, i) => plot($('chart-' + i), p.series, p.opts));
  drawScene();
}
window.addEventListener('hashchange', () => {
  active = initial();
  state = defaults();
  cursor = 0.43;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
});
window.addEventListener('resize', () => requestAnimationFrame(update));
for (const l of ['fr', 'en'])
  $(l).onclick = () => {
    lang = l;
    localStorage.setItem('signal-language', l);
    render();
  };
render();
