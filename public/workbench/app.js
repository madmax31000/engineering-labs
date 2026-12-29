import { VERSION } from '../core/version.js';
import { plotSteps } from '../core/plot.js';
import {
  MAX_FILE,
  MAX_STAGES,
  readWav,
  readCsv,
  channelData,
  demo,
  csvExport,
  wavExport
} from './engine.js';
import { generateSignal, pipelineCode } from './advanced.js';
import { parseConfig } from './config.js';
import { acquireSerial } from './serial.js';
const $ = id => document.getElementById(id);
let lang = localStorage.getItem('signal-language') === 'en' ? 'en' : 'fr';
const tr = (a, b) => (lang === 'en' ? b : a);
const types = {
  lowpass: ['Passe-bas', 'Low-pass'],
  highpass: ['Passe-haut', 'High-pass'],
  bandpass: ['Passe-bande', 'Band-pass'],
  notch: ['Coupe-bande', 'Notch'],
  moving: ['Moyenne glissante', 'Moving average'],
  gain: ['Gain', 'Gain'],
  dc: ['Retrait de la composante DC', 'DC removal'],
  normalize: ['Normalisation crête', 'Peak normalization']
};
const errors = {
  config_format: [
    'Fichier de configuration illisible (JSON attendu).',
    'Unreadable configuration file (JSON expected).'
  ],
  config_chain: [
    'Configuration : chaîne de traitement absente ou trop longue (32 étapes au plus).',
    'Configuration: processing chain missing or too long (32 stages at most).'
  ],
  config_stage: [
    'Configuration : type d’opération inconnu.',
    'Configuration: unknown operation type.'
  ],
  config_parameter: [
    'Configuration : paramètre manquant ou non numérique.',
    'Configuration: missing or non-numeric parameter.'
  ],
  config_setting: [
    'Configuration : réglage d’analyse non reconnu.',
    'Configuration: unrecognised analysis setting.'
  ],
  config_generator: [
    'Configuration : paramètres du générateur invalides.',
    'Configuration: invalid generator parameters.'
  ],
  invalid_number: [
    'Valeur non finie ou hors plage numérique.',
    'Non-finite or out-of-range value.'
  ],
  invalid_rate: [
    'Fréquence d’échantillonnage invalide (0,01 Hz–10 MHz).',
    'Invalid sample rate (0.01 Hz–10 MHz).'
  ],
  too_short: ['Au moins 16 échantillons sont nécessaires.', 'At least 16 samples are required.'],
  too_long: [
    'Limite de 524 288 échantillons par canal dépassée.',
    'Limit of 524,288 samples per channel exceeded.'
  ],
  too_large: ['Le fichier dépasse 32 Mo.', 'File exceeds 32 MB.'],
  wav_format: [
    'Structure WAV invalide, format non reconnu ou tronqué.',
    'Invalid, unrecognized or truncated WAV structure.'
  ],
  wav_unsupported: [
    'WAV non pris en charge : PCM 8/16/24/32 bits ou float32 mono/stéréo.',
    'Unsupported WAV: mono/stereo PCM 8/16/24/32-bit or float32 required.'
  ],
  csv_numeric: [
    'CSV : valeurs numériques sans cellule vide ; virgule décimale seulement si les colonnes sont séparées par « ; » ou une tabulation.',
    'CSV: numeric values, no empty cells; decimal comma only when columns are separated by “;” or a tab.'
  ],
  csv_columns: [
    'CSV : une colonne valeur, deux colonnes temps/valeur ou le CSV de comparaison exporté. Avec des virgules décimales, séparez les colonnes par « ; ».',
    'CSV: one value column, time/value columns, or exported comparison CSV. With decimal commas, separate columns with “;”.'
  ],
  csv_time: [
    'Temps non croissants ou échantillonnage irrégulier (tolérance 0,1 %).',
    'Non-increasing time or irregular sampling (0.1% tolerance).'
  ],
  filter_bounds: [
    'Le filtre exige 10⁻⁶ Fs ≤ f ≤ (0,5 − 10⁻⁶) Fs et 0,1 ≤ Q ≤ 50.',
    'Filter requires 10⁻⁶ Fs ≤ f ≤ (0.5 − 10⁻⁶) Fs and 0.1 ≤ Q ≤ 50.'
  ],
  moving_bounds: [
    'Nombre d’échantillons entier entre 1 et 4096.',
    'Window length must be an integer from 1 to 4096.'
  ],
  gain_bounds: ['Gain de −60 à +60 dB.', 'Gain must be −60 to +60 dB.'],
  wav_rate: [
    'L’export WAV exige une fréquence entière (Hz).',
    'WAV export requires an integer sample rate (Hz).'
  ],
  wav_range: ['Amplitude trop élevée pour float32.', 'Amplitude too large for float32.'],
  too_many_stages: ['Maximum 12 opérations.', 'Maximum 12 operations.'],
  file_read: ['Impossible de lire ce fichier.', 'Unable to read this file.'],
  worker: [
    'Le moteur de calcul a rencontré une erreur.',
    'The calculation engine encountered an error.'
  ]
};
Object.assign(errors, {
  generator_bounds: [
    'Paramètres invalides : fréquences positives sous Nyquist, durée et amplitude bornées.',
    'Invalid generator parameters: positive frequencies below Nyquist, bounded duration and amplitude.'
  ],
  threshold_bounds: ['Seuil strictement positif requis.', 'Positive threshold required.'],
  serial_data: [
    'Données série invalides ou acquisition hors limites.',
    'Invalid serial data or acquisition bounds.'
  ],
  serial_cancelled: [
    'Acquisition annulée ou interrompue.',
    'Acquisition cancelled or interrupted.'
  ],
  serial_unavailable: [
    'Web Serial indisponible sur ce navigateur.',
    'Web Serial unavailable in this browser.'
  ]
});
const errorText = e =>
  errors[e]?.[lang === 'fr' ? 0 : 1] ||
  tr('Erreur de calcul ou de fichier.', 'Calculation or file error.');
const fmt = (x, n = 4) =>
  x === null
    ? '—'
    : Math.abs(x) >= 1e5 || (Math.abs(x) > 0 && Math.abs(x) < 0.001)
      ? x.toExponential(3).replace('.', lang === 'fr' ? ',' : '.')
      : Number(x.toPrecision(n)).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', {
          maximumSignificantDigits: n
        });
const number = (x, n = 4) => Number(x.toPrecision(n));
let tap = null,
  dragIndex = -1,
  serialController = null;
const activeStages = () => (tap === null ? stages : stages.slice(0, tap));
let source = demo(),
  sourceName = '',
  channel = 0,
  stages = [],
  result = null,
  revision = 0,
  fileToken = 0,
  timer,
  workerFailures = 0,
  sourceSerial = 0,
  fileError = null,
  processError = null;
let worker;
// The worker is recreated after a crash and the last request is sent again once;
// a second consecutive crash is reported to the user instead of looping.
function startWorker() {
  const instance = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker = instance;
  instance.onerror = event => {
    event.preventDefault?.();
    instance.terminate();
    if (worker !== instance) return; // late error from a replaced worker
    workerFailures++;
    if (workerFailures === 1) {
      startWorker();
      schedule();
      return;
    }
    // Persistent failure: report it; a new worker is created only on the next request.
    worker = null;
    processError = 'worker';
    showError('process-error', processError);
    $('status').textContent = errorText('worker');
    setBusy(false);
    setExport(false);
  };
  instance.onmessage = receive;
}
startWorker();
function setBusy(on) {
  document.querySelector('.wb-main')?.setAttribute('aria-busy', String(on));
  document.body.classList.toggle('wb-computing', on);
}
const defaultStage = type => ({
  type,
  bypass: false,
  ...(['lowpass', 'highpass', 'bandpass', 'notch'].includes(type)
    ? { fc: number(source.fs * 0.08, 6), q: 0.70710678 }
    : type === 'moving'
      ? { n: 8 }
      : type === 'gain'
        ? { db: 0 }
        : {})
});
function defaultChain() {
  return [{ ...defaultStage('dc') }, { ...defaultStage('lowpass'), fc: 80 }];
}
stages = defaultChain();
function showError(id, code) {
  $(id).hidden = !code;
  $(id).textContent = code ? errorText(code) : '';
}
function updateLabels() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-fr]').forEach(e => (e.textContent = e.dataset[lang]));
  document
    .querySelectorAll('[data-label-fr]')
    .forEach(e => e.setAttribute('aria-label', e.dataset[lang === 'fr' ? 'labelFr' : 'labelEn']));
  for (const l of ['fr', 'en']) $(l).setAttribute('aria-pressed', String(l === lang));
  $('file').setAttribute(
    'aria-label',
    tr('Importer un fichier WAV ou CSV', 'Import a WAV or CSV file')
  );
  $('stage-select').setAttribute('aria-label', tr('Type de traitement', 'Processing type'));
  $('window').setAttribute('aria-label', tr('Fenêtre FFT', 'FFT window'));
  $('freq-zoom').setAttribute('aria-label', tr('Étendue fréquentielle', 'Frequency extent'));
  $('db-span').setAttribute('aria-label', tr('Dynamique affichée', 'Displayed dynamic range'));
  $('wave').setAttribute(
    'aria-label',
    tr('Signal temporel avant et après', 'Before and after waveform')
  );
  $('spectrum').setAttribute(
    'aria-label',
    tr('Spectre avant et après', 'Before and after spectrum')
  );
  const selected = $('stage-select').value;
  $('stage-select').replaceChildren();
  for (const [v, n] of Object.entries(types)) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = n[lang === 'fr' ? 0 : 1];
    $('stage-select').append(o);
  }
  if (selected && types[selected]) $('stage-select').value = selected;
  sourceInfo();
  renderStages();
  showError('file-error', fileError);
  showError('process-error', processError);
  if (result) renderResult(result);
  else schedule();
}
function sourceInfo() {
  $('source-name').textContent =
    source.format === 'DEMO'
      ? tr('Signal synthétique de calibration', 'Synthetic calibration signal')
      : sourceName;
  $('source-format').textContent =
    source.format === 'DEMO'
      ? tr('30 Hz + 240 Hz + DC · données synthétiques', '30 Hz + 240 Hz + DC · synthetic data')
      : source.format === 'WAV'
        ? 'WAV · ' +
          source.bits +
          ' bit · ' +
          (source.channels === 2 ? tr('stéréo', 'stereo') : tr('mono', 'mono'))
        : source.format === 'GEN'
          ? tr('Signal généré · ', 'Generated signal · ') + source.generator.kind
          : source.format === 'SERIAL'
            ? tr('Série · Fs nominale', 'Serial · nominal Fs')
            : 'CSV · ' + tr('mesures importées', 'imported measurements');
  $('sample-rate').textContent = fmt(source.fs, 8) + ' Hz';
  $('sample-count').textContent = source.signals[0].length.toLocaleString(
    lang === 'fr' ? 'fr-FR' : 'en-US'
  );
  $('source-duration').textContent = fmt(source.signals[0].length / source.fs, 6) + ' s';
  $('channel-wrap').hidden = source.channels !== 2;
  $('channel').replaceChildren();
  if (source.channels === 2) {
    for (const [value, title] of source.comparison
      ? [
          ['0', tr('Entrée', 'Input')],
          ['1', tr('Sortie', 'Output')]
        ]
      : [
          ['0', tr('Gauche', 'Left')],
          ['1', tr('Droite', 'Right')],
          ['mix', tr('Moyenne L/R', 'L/R average')]
        ]) {
      let o = document.createElement('option');
      o.value = value;
      o.textContent = title;
      $('channel').append(o);
    }
    $('channel').value = channel;
  }
}
function renderFlow() {
  const root = $('flow-nodes');
  root.replaceChildren();
  const nodes = [
    tr('Entrée', 'Input'),
    ...stages.map(s => types[s.type][lang === 'fr' ? 0 : 1] + (s.bypass ? ' · OFF' : '')),
    tr('Sortie', 'Output')
  ];
  nodes.forEach((name, i) => {
    if (i) {
      const arrow = document.createElement('span');
      arrow.textContent = '→';
      arrow.setAttribute('aria-hidden', 'true');
      root.append(arrow);
    }
    const b = document.createElement('button');
    b.textContent = name;
    const t = i === nodes.length - 1 ? null : i;
    b.setAttribute('aria-pressed', String(tap === t));
    b.onclick = () => {
      tap = t;
      renderFlow();
      schedule();
    };
    root.append(b);
  });
}
function renderStages() {
  renderFlow();
  $('stages').replaceChildren();
  $('add').disabled = stages.length >= MAX_STAGES;
  $('clear').disabled = !stages.length;
  stages.forEach((s, i) => {
    const article = document.createElement('article');
    article.className = 'stage' + (s.bypass ? ' bypassed' : '');
    article.draggable = true;
    article.ondragstart = e => {
      dragIndex = i;
      e.dataTransfer.setData('text/plain', String(i));
      e.dataTransfer.effectAllowed = 'move';
    };
    article.ondragover = e => {
      if (dragIndex >= 0) e.preventDefault();
    };
    article.ondragend = () => (dragIndex = -1);
    article.ondrop = e => {
      e.preventDefault();
      if (dragIndex >= 0 && dragIndex !== i) {
        const [m] = stages.splice(dragIndex, 1);
        stages.splice(i, 0, m);
        tap = null;
        renderStages();
        schedule();
      }
      dragIndex = -1;
    };
    let label = types[s.type][lang === 'fr' ? 0 : 1];
    const titles = [
      tr('Monter', 'Move up'),
      tr('Descendre', 'Move down'),
      tr('Supprimer', 'Remove')
    ];
    const controls = ['↑', '↓', '×']
      .map(
        (m, k) =>
          '<button type="button" data-action="' +
          k +
          '" title="' +
          titles[k] +
          '" aria-label="' +
          titles[k] +
          ' ' +
          label +
          '" ' +
          ((k === 0 && i === 0) || (k === 1 && i === stages.length - 1) ? 'disabled' : '') +
          '>' +
          m +
          '</button>'
      )
      .join('');
    article.innerHTML =
      '<div class="stage-title"><strong><span class="stage-index">' +
      String(i + 1).padStart(2, '0') +
      '</span>' +
      label +
      '</strong><div class="stage-actions">' +
      controls +
      '</div></div><div class="stage-fields"></div><label class="stage-bypass"><input type="checkbox" ' +
      (s.bypass ? 'checked' : '') +
      '><span>' +
      tr('Désactiver', 'Bypass') +
      '</span></label>';
    const fields = article.querySelector('.stage-fields');
    const addField = (key, name, min, max, step) => {
      const l = document.createElement('label');
      l.textContent = name;
      const input = document.createElement('input');
      input.type = 'number';
      input.min = min;
      input.max = max;
      input.step = step;
      input.value = s[key];
      input.setAttribute('aria-label', name + ' — ' + label);
      input.addEventListener('input', () => {
        s[key] = input.value === '' ? NaN : +input.value;
        schedule();
      });
      l.append(input);
      fields.append(l);
    };
    if ('fc' in s) {
      addField(
        'fc',
        tr('Fréquence (Hz)', 'Frequency (Hz)'),
        source.fs * 1e-6,
        source.fs * (0.5 - 1e-6),
        'any'
      );
      addField('q', 'Q', 0.1, 50, 'any');
    }
    if ('n' in s) addField('n', tr('Échantillons', 'Samples'), 1, 4096, 1);
    if ('db' in s) addField('db', tr('Gain (dB)', 'Gain (dB)'), -60, 60, 'any');
    if (!fields.children.length) fields.hidden = true;
    article.querySelector('input[type=checkbox]').onchange = e => {
      s.bypass = e.target.checked;
      article.classList.toggle('bypassed', s.bypass);
      renderFlow();
      schedule();
    };
    article.querySelectorAll('[data-action]').forEach(
      b =>
        (b.onclick = () => {
          const a = Number(b.dataset.action);
          if (a === 2) stages.splice(i, 1);
          else {
            const j = i + (a === 0 ? -1 : 1);
            [stages[i], stages[j]] = [stages[j], stages[i]];
          }
          tap = null;
          renderStages();
          schedule();
        })
    );
    $('stages').append(article);
  });
}
function setSource(s, name) {
  tap = null;
  source = s;
  sourceSerial++;
  sourceName = name;
  channel = s.comparison ? 1 : 0;
  stages = s.format === 'DEMO' ? defaultChain() : [];
  $('position').value = 0;
  $('view').value = s.format === 'DEMO' ? '.1' : 'all';
  fileError = null;
  sourceInfo();
  showError('file-error', null);
  renderStages();
  schedule();
}
$('demo').onclick = () => {
  fileToken++;
  setSource(demo(), '');
};
$('file').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const token = ++fileToken,
    rate = $('csv-rate').value;
  fileError = null;
  showError('file-error', null);
  try {
    if (f.size > MAX_FILE) throw Error('too_large');
    const s = f.name.toLowerCase().endsWith('.wav')
      ? readWav(await f.arrayBuffer())
      : readCsv(await f.text(), rate);
    if (token !== fileToken) return;
    setSource(s, f.name);
  } catch (e) {
    if (token !== fileToken) return;
    fileError = e.message;
    showError('file-error', fileError);
  }
};
$('channel').onchange = e => {
  channel = e.target.value;
  schedule();
};
$('clear').onclick = () => {
  stages = [];
  tap = null;
  renderStages();
  schedule();
};
$('add').onclick = () => {
  if (stages.length < MAX_STAGES) {
    stages.push(defaultStage($('stage-select').value));
    tap = null;
    renderStages();
    schedule();
  }
};
for (const id of ['view', 'position', 'fft-size', 'window', 'tf-size', 'threshold'])
  $(id).oninput = schedule;
for (const id of ['freq-zoom', 'db-span'])
  $(id).onchange = () => {
    if (result) renderResult(result);
  };
function setExport(enabled) {
  for (const id of [
    'export-csv',
    'export-wav',
    'export-json',
    'export-python',
    'export-matlab',
    'print'
  ])
    $(id).disabled = !enabled;
  $('export-wav').disabled = !enabled || !Number.isInteger(source.fs);
}
// FFT sizes longer than the signal would silently fall back to a smaller block:
// disable them and select the largest size that fits (largest power of two ≤ n).
function limitFftSizes(n) {
  const select = $('fft-size'),
    largest = 2 ** Math.floor(Math.log2(Math.max(n, 1)));
  let fits = null;
  for (const option of select.options) {
    option.disabled = Number(option.value) > largest;
    if (!option.disabled) fits = option;
  }
  if (select.selectedOptions[0]?.disabled && fits) select.value = fits.value;
}
function schedule() {
  revision++;
  result = null;
  setExport(false);
  processError = null;
  showError('process-error', null);
  $('status').textContent = tr('Calcul en cours…', 'Processing…');
  clearTimeout(timer);
  const id = revision;
  setBusy(true);
  timer = setTimeout(() => {
    const input = channelData(source, channel),
      n = input.length,
      fs = source.fs,
      length =
        $('view').value === 'all'
          ? n
          : Math.min(n, Math.max(16, Math.round(Number($('view').value) * fs))),
      start = Math.round(((n - length) * Number($('position').value)) / 1000);
    $('position').disabled = length === n;
    limitFftSizes(n);
    if (!worker) startWorker();
    worker.postMessage({
      id,
      sourceKey: sourceSerial + ':' + channel,
      input,
      fs,
      origin: source.origin,
      stages: activeStages(),
      tfSize: +$('tf-size').value,
      threshold: +$('threshold').value,
      start,
      length,
      fftSize: +$('fft-size').value,
      window: $('window').value
    });
    $('position-text').value = fmt(source.origin + start / fs, 6) + ' s';
  }, 85);
}
function receive(e) {
  const r = e.data;
  if (r.id !== revision) return;
  workerFailures = 0;
  setBusy(false);
  if (r.error) {
    renderToken++; // a drawing of the previous result must not resume
    result = null;
    processError = r.error;
    showError('process-error', processError);
    $('status').textContent = tr('Résultat indisponible', 'Result unavailable');
    $('stats').replaceChildren();
    for (const id of ['wave', 'spectrum', 'spectrogram', 'psd']) {
      const c = $(id);
      c.getContext('2d').clearRect(0, 0, c.width, c.height);
    }
    $('fft-info').textContent = '';
    $('tf-info').textContent = '';
    $('diagnostics').textContent = '';
    $('report').textContent = '';
    return;
  }
  result = r;
  renderProgressively(r);
  setExport(true);
}
/** Draws a result synchronously (language change, resize, chain edits). */
function renderResult(r) {
  renderToken++; // cancels a progressive drawing still in flight
  const steps = renderSteps(r);
  while (!steps.next().done);
}
let renderToken = 0;
/** First drawing of a worker result: yield between series, so no single task blocks input for long. */
function renderProgressively(r) {
  const mine = ++renderToken,
    steps = renderSteps(r);
  const next = () => mine === renderToken && !steps.next().done && setTimeout(next, 0);
  next();
}
function* renderSteps(r) {
  const names = [
      tr('Moyenne', 'Mean'),
      'RMS',
      tr('Crête absolue', 'Absolute peak'),
      tr('Pic spectral (hors DC)', 'Spectral peak (excl. DC)')
    ],
    keys = ['mean', 'rms', 'peak'],
    u = source.unit;
  $('stats').replaceChildren();
  for (let i = 0; i < 4; i++) {
    const div = document.createElement('div');
    div.className = 'wb-stat';
    const span = document.createElement('span');
    span.textContent = names[i];
    const strong = document.createElement('strong'),
      small = document.createElement('small');
    const val = j =>
      i === 3
        ? r.spectra[j].peakHz === null
          ? '—'
          : fmt(r.spectra[j].peakHz, 6) + ' Hz'
        : fmt(r.stats[j][keys[i]], 5) + ' ' + u;
    strong.textContent = val(1);
    small.textContent = val(0);
    div.append(span, strong, small);
    $('stats').append(div);
  }
  yield;
  const colors = ['#84b1cc', '#f9ba76'];
  const series = r.waves.map((data, i) => ({
    data,
    color: colors[i],
    width: i === 0 ? 1 : 1.55,
    alpha: i === 0 ? 0.8 : 1
  }));
  yield* plotSteps($('wave'), series, {
    decimal: lang === 'fr' ? ',' : '.',
    xlabel: 't (s)',
    ylabel: u
  });
  yield;
  const curves = r.spectra.map((s, i) => ({
    data: Array.from(s.amplitude, (v, k) => ({
      x: k * s.df,
      y: 20 * Math.log10(Math.max(1e-12, v))
    })),
    color: colors[i],
    width: i === 0 ? 1 : 1.55,
    alpha: i === 0 ? 0.8 : 1
  }));
  const fmax = (source.fs / 2) * Number($('freq-zoom').value),
    span = Number($('db-span').value);
  let peakDb = -240;
  for (const c of curves) for (const p of c.data) if (p.x <= fmax) peakDb = Math.max(peakDb, p.y);
  const top = Math.ceil(peakDb / 10) * 10;
  yield* plotSteps($('spectrum'), curves, {
    decimal: lang === 'fr' ? ',' : '.',
    xlim: [0, fmax],
    ylim: [top - span, top],
    xlabel: 'f (Hz)',
    ylabel: 'dB re 1 ' + u
  });
  const a = r.spectra[0];
  $('fft-info').textContent =
    'N = ' +
    a.n +
    ' · Δf = ' +
    fmt(a.df, 6) +
    ' Hz · ' +
    tr('Bloc', 'Block') +
    ' ' +
    fmt(source.origin + a.start / source.fs, 6) +
    '–' +
    fmt(source.origin + (a.start + a.n) / source.fs, 6) +
    ' s · ' +
    ($('window').value === 'hann' ? 'Hann' : tr('Rectangulaire', 'Rectangular'));
  yield;
  yield* advancedSteps(r);
  // Last, so "complete" means every chart and text of this result is drawn.
  $('status').textContent =
    tr('Calcul terminé · ', 'Processing complete · ') +
    activeStages().filter(s => !s.bypass).length +
    ' ' +
    tr('opération(s)', 'operation(s)');
}
function download(data, type, ext, name) {
  const blob = new Blob([data], { type }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name || 'signal-lab-result.' + ext;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
$('export-csv').onclick = () => {
  if (result)
    download(
      csvExport(channelData(source, channel), result.output, source.fs, source.origin),
      'text/csv;charset=utf-8',
      'csv'
    );
};
$('export-wav').onclick = () => {
  if (result)
    try {
      download(wavExport(result.output, source.fs), 'audio/wav', 'wav');
    } catch (e) {
      processError = e.message;
      showError('process-error', processError);
    }
};
$('export-json').onclick = () => {
  if (!result) return;
  download(
    JSON.stringify(
      {
        version: VERSION,
        source: {
          name: sourceName || 'synthetic calibration',
          format: source.format,
          fs: source.fs,
          channel,
          origin_s: source.origin,
          samples: result.output.length,
          unit: source.unit
        },
        chain: activeStages(),
        selectedNode: tap,
        // Analysis settings: with chain and generator, this file restores the session.
        settings: {
          view: $('view').value,
          position: +$('position').value,
          fftSize: $('fft-size').value,
          window: $('window').value,
          tfSize: $('tf-size').value,
          threshold: +$('threshold').value
        },
        timeFrequency: {
          n: result.tf[1].n,
          hop: result.tf[1].hop,
          frames: result.tf[1].frames,
          window: 'periodic Hann',
          detrend: false,
          scaling: 'one-sided density'
        },
        diagnostics: {
          threshold: +$('threshold').value,
          input: result.diagnostics[0],
          output: result.diagnostics[1]
        },
        generator: source.generator,
        nominalRate: source.nominal || false,
        statistics: { input: result.stats[0], output: result.stats[1] },
        fft: {
          n: result.spectra[0].n,
          df_hz: result.spectra[0].df,
          start_sample: result.spectra[0].start,
          window: $('window').value,
          input_peak_hz: result.spectra[0].peakHz,
          output_peak_hz: result.spectra[1].peakHz
        }
      },
      null,
      2
    ),
    'application/json',
    'json'
  );
};
function* advancedSteps(r) {
  const a = r.tf[1],
    canvas = $('spectrogram'),
    dpr = Math.min(devicePixelRatio || 1, 2),
    W = Math.max(280, canvas.clientWidth),
    H = canvas.clientHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#17232b';
  ctx.fillRect(0, 0, W, H);
  const left = 56,
    top = 12,
    cw = W - left - 16,
    ch = H - 42;
  let max = 1e-300;
  for (const p of a.density) max = Math.max(max, p);
  const img = document.createElement('canvas');
  img.width = a.frames;
  img.height = a.bins;
  const ic = img.getContext('2d'),
    pixels = ic.createImageData(a.frames, a.bins);
  for (let j = 0; j < a.frames; j++) {
    if (j && j % 16 === 0) yield;
    for (let k = 0; k < a.bins; k++) {
      const v = Math.max(
        0,
        Math.min(1, (10 * Math.log10(Math.max(1e-300, a.density[j * a.bins + k]) / max) + 80) / 80)
      );
      const p = 4 * ((a.bins - 1 - k) * a.frames + j);
      pixels.data[p] = Math.round(20 + 235 * v);
      pixels.data[p + 1] = Math.round(35 + 150 * v * v);
      pixels.data[p + 2] = Math.round(50 + 65 * Math.sin(Math.PI * v));
      pixels.data[p + 3] = 255;
    }
  }
  ic.putImageData(pixels, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, left, top, cw, ch);
  ctx.fillStyle = '#c5cccb';
  ctx.font = '11px monospace';
  for (let i = 0; i <= 4; i++) {
    const f = i / 4;
    ctx.textAlign = 'right';
    ctx.fillText(fmt((source.fs / 2) * (1 - f), 4), left - 5, top + f * ch + 4);
    ctx.textAlign = i === 0 ? 'left' : i === 4 ? 'right' : 'center';
    ctx.fillText(
      fmt(source.origin + a.firstCenter + (a.lastCenter - a.firstCenter) * f, 4),
      left + f * cw,
      H - 13
    );
  }
  ctx.textAlign = 'left';
  ctx.fillText('Hz', 4, 10);
  ctx.fillText('s', W - 12, H - 2);
  $('tf-info').textContent =
    (a.hop > a.n
      ? tr('Blocs espacés (couverture partielle) · ', 'Spaced blocks (partial coverage) · ')
      : '') +
    'N = ' +
    a.n +
    ' · Δf = ' +
    fmt(a.df) +
    ' Hz · ' +
    tr('pas', 'hop') +
    ' = ' +
    a.hop +
    ' · ' +
    a.frames +
    ' ' +
    tr('blocs', 'frames') +
    ' · ' +
    tr(
      'couleur : −80 à 0 dB relatifs au maximum de densité',
      'color: −80 to 0 dB relative to maximum density'
    );
  yield;
  const curves = r.tf.map((v, i) => ({
    data: Array.from(v.psd, (p, k) => ({ x: k * v.df, y: 10 * Math.log10(Math.max(1e-240, p)) })),
    color: ['#84b1cc', '#f9ba76'][i],
    width: 1.5
  }));
  let pmax = -2400;
  for (const c of curves) for (const p of c.data) pmax = Math.max(pmax, p.y);
  const hi = Math.ceil(pmax / 10) * 10;
  yield* plotSteps($('psd'), curves, {
    decimal: lang === 'fr' ? ',' : '.',
    xlim: [0, source.fs / 2],
    ylim: [hi - 120, hi],
    xlabel: 'f (Hz)',
    ylabel: 'dB re 1 ' + source.unit + '²/Hz'
  });
  $('diagnostics').textContent = r.diagnostics
    .map(
      (d, i) =>
        (i ? tr('Sortie', 'Output') : tr('Entrée', 'Input')) +
        ' : ' +
        tr('facteur de crête', 'crest factor') +
        ' ' +
        fmt(d.crest) +
        ' · ' +
        fmt(d.fraction * 100) +
        ' % ' +
        tr('au seuil', 'at threshold') +
        ' · ' +
        d.zeroCrossings +
        ' ' +
        tr('changements de signe', 'sign crossings')
    )
    .join(' | ');
  $('report').textContent =
    tr('Rapport Signal Lab — ', 'Signal Lab report — ') +
    $('source-name').textContent +
    ' · Fs=' +
    source.fs +
    ' Hz · N=' +
    r.output.length +
    ' · ' +
    activeStages()
      .map(s => types[s.type][lang === 'fr' ? 0 : 1] + ' ' + JSON.stringify(s))
      .join(' → ') +
    ' · RMS ' +
    fmt(r.stats[0].rms) +
    ' → ' +
    fmt(r.stats[1].rms) +
    ' · ' +
    $('tf-info').textContent +
    ' · ' +
    $('diagnostics').textContent;
}
$('config-file').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 1e6) throw Error('config_format');
    const config = parseConfig(await file.text());
    if (config.generator) {
      fileToken++;
      setSource(generateSignal(config.generator), tr('Générateur', 'Generator'));
      const g = config.generator;
      for (const [id, v] of [
        ['gen-kind', g.kind],
        ['gen-fs', g.fs],
        ['gen-duration', g.duration],
        ['gen-f0', g.f0],
        ['gen-f1', g.f1],
        ['gen-amp', g.amplitude],
        ['gen-noise', g.noise]
      ])
        $(id).value = v;
    }
    stages = config.chain;
    tap = null;
    const s = config.settings,
      ids = {
        view: 'view',
        position: 'position',
        fftSize: 'fft-size',
        window: 'window',
        tfSize: 'tf-size',
        threshold: 'threshold'
      };
    for (const [k, id] of Object.entries(ids)) if (s[k] !== undefined) $(id).value = s[k];
    renderStages();
    schedule();
    showError('file-error', null);
  } catch (error) {
    fileError = error.message;
    showError('file-error', fileError);
  }
};
$('generate').onclick = () => {
  try {
    fileToken++;
    setSource(
      generateSignal({
        kind: $('gen-kind').value,
        fs: +$('gen-fs').value,
        duration: +$('gen-duration').value,
        f0: +$('gen-f0').value,
        f1: +$('gen-f1').value,
        amplitude: +$('gen-amp').value,
        noise: +$('gen-noise').value
      }),
      tr('Générateur', 'Generator')
    );
  } catch (e) {
    fileError = e.message;
    showError('file-error', fileError);
  }
};
$('serial-start').onclick = async () => {
  if (serialController) return;
  const controller = new AbortController();
  serialController = controller;
  $('serial-start').disabled = true;
  $('serial-stop').disabled = false;
  const token = ++fileToken;
  try {
    const s = await acquireSerial({
      fs: +$('serial-fs').value,
      count: +$('serial-count').value,
      signal: controller.signal,
      onProgress: n =>
        ($('serial-state').textContent = n + ' ' + tr('échantillons reçus', 'samples received'))
    });
    if (token === fileToken) setSource(s, tr('Acquisition série', 'Serial acquisition'));
    $('serial-state').textContent = tr('Acquisition terminée.', 'Acquisition complete.');
  } catch (e) {
    $('serial-state').textContent = errorText(e.message);
  } finally {
    serialController = null;
    $('serial-start').disabled = false;
    $('serial-stop').disabled = true;
  }
};
$('serial-stop').onclick = () => serialController?.abort();
$('export-python').onclick = () => {
  if (result) download(pipelineCode(activeStages(), source.fs), 'text/plain', 'py');
};
$('export-matlab').onclick = () => {
  if (result)
    download(pipelineCode(activeStages(), source.fs, 'matlab'), 'text/plain', 'm', 'signal_lab.m');
};
$('print').onclick = () => {
  if (result) window.print();
};
for (const l of ['fr', 'en'])
  $(l).onclick = () => {
    lang = l;
    localStorage.setItem('signal-language', l);
    updateLabels();
  };
let resizeFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    if (result) renderResult(result);
  });
}).observe($('wave'));
updateLabels();
