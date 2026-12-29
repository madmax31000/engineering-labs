import { labs, fill } from './labs.js';
import { LEVELS } from '../signal/metadata.js';
import { bibliography } from '../signal/bibliography.js';
import { catalog } from '../signal/catalog.js'; // names only: the models are not needed here
const questions = [
  [
    'sampling',
    ['Échantillonnage', 'Sampling'],
    [
      'Un sinus de 700 Hz est échantillonné à 1 kHz. Quelle fréquence repliée observe-t-on ?',
      'A 700 Hz sine is sampled at 1 kHz. What aliased frequency is observed?'
    ],
    ['700 Hz', '300 Hz', '200 Hz'],
    1,
    [
      '|700 − 1000| = 300 Hz. Le spectre se replie dans [0, Fs/2].',
      '|700 − 1000| = 300 Hz. The spectrum folds into [0, Fs/2].'
    ]
  ],
  [
    'fourier',
    ['Résolution fréquentielle', 'Frequency resolution'],
    [
      'Une FFT de 2048 points à Fs = 4096 Hz : quel est l’espacement des bins ?',
      'A 2048-point FFT at Fs = 4096 Hz: what is bin spacing?'
    ],
    ['0.5 Hz', '2 Hz', '4 Hz'],
    1,
    [
      'Δf = Fs/N = 2 Hz. L’espacement des bins ne garantit pas la séparation de deux tons proches.',
      'Δf = Fs/N = 2 Hz. Bin spacing does not guarantee separation of close tones.'
    ]
  ],
  [
    'filters',
    ['Filtre de Butterworth', 'Butterworth filter'],
    [
      'Pour un Butterworth passe-bas, quel est le gain à la fréquence de coupure ?',
      'For a Butterworth low-pass, what is the gain at cutoff?'
    ],
    ['0 dB', '−3.01 dB', '−6.02 dB'],
    1,
    [
      'La puissance est divisée par deux ; l’amplitude vaut 1/√2.',
      'Power is halved; amplitude is 1/√2.'
    ]
  ],
  [
    'convolution',
    ['Systèmes linéaires', 'Linear systems'],
    [
      'Les séquences x = [1,2] et h = [1,−1] sont convoluées. Quel est le résultat ?',
      'Sequences x = [1,2] and h = [1,−1] are convolved. What is the result?'
    ],
    ['[1,1,−2]', '[1,−2]', '[2,1,−1]'],
    0,
    [
      'y[0]=1, y[1]=2−1=1, y[2]=−2. Longueur : M+N−1.',
      'y[0]=1, y[1]=2−1=1, y[2]=−2. Length: M+N−1.'
    ]
  ],
  [
    'qam',
    ['Constellation', 'Constellation'],
    [
      'Combien de bits par symbole transporte une 16-QAM idéale, hors codage ?',
      'How many bits per symbol does ideal 16-QAM carry, excluding coding?'
    ],
    ['2', '4', '16'],
    1,
    [
      'log₂(16)=4 bits par symbole. Le débit utile dépend ensuite du codage et du protocole.',
      'log₂(16)=4 bits per symbol. Net rate also depends on coding and protocol.'
    ]
  ],
  [
    'workbench',
    ['Mesure RMS', 'RMS measurement'],
    [
      'Un sinus pur d’amplitude crête 2 V, observé sur un nombre entier de périodes, possède quel RMS ?',
      'A pure sine with 2 V peak amplitude, observed over whole periods, has what RMS?'
    ],
    ['1 V', '2 V', '√2 V'],
    2,
    ['RMS = A/√2 = √2 V. Attention à la composante continue.', 'RMS = A/√2 = √2 V. Watch for DC.']
  ],
  [
    'workbench',
    ['Densité spectrale', 'Spectral density'],
    [
      'Quelle unité convient à une PSD unilatérale, si le signal est en volts ?',
      'What unit applies to one-sided PSD when the signal is in volts?'
    ],
    ['V/Hz', 'V²/Hz', 'V²'],
    1,
    [
      'L’intégrale fréquentielle de la PSD est une puissance moyenne en V² (au sens carré du signal).',
      'The frequency integral of PSD gives mean square in V².'
    ]
  ],
  [
    'workbench',
    ['Gain et décibels', 'Gain and decibels'],
    [
      'Un gain d’amplitude de +6,0206 dB multiplie le signal approximativement par combien ?',
      'An amplitude gain of +6.0206 dB multiplies the signal by approximately what?'
    ],
    ['2', '4', '10'],
    0,
    [
      '10^(6,0206/20) ≈ 2. Le carré de l’amplitude est multiplié par 4.',
      '10^(6.0206/20) ≈ 2. Squared amplitude is multiplied by 4.'
    ]
  ]
];
let lang = localStorage.getItem('signal-language') === 'en' ? 'en' : 'fr';
let answers = {};
try {
  answers = JSON.parse(localStorage.getItem('signal-academy-v1') || '{}') || {};
} catch {
  answers = {}; // unreadable saved progress: start fresh
}
const tr = (a, b) => (lang === 'en' ? b : a),
  $ = id => document.getElementById(id);
function render() {
  const l = lang === 'fr' ? 0 : 1;
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-fr]').forEach(e => (e.textContent = e.dataset[lang]));
  document
    .querySelectorAll('[data-label-fr]')
    .forEach(e => e.setAttribute('aria-label', e.dataset[lang === 'fr' ? 'labelFr' : 'labelEn']));
  for (const x of ['fr', 'en']) $(x).setAttribute('aria-pressed', String(x === lang));
  const count = questions.filter((q, i) => answers[i] === q[4]).length;
  $('score').textContent =
    count + ' / ' + questions.length + ' ' + tr('réponses correctes', 'correct answers');
  $('progress').value = count;
  $('lessons').replaceChildren();
  questions.forEach((q, i) => {
    const a = document.createElement('article');
    a.className = 'ac-lesson';
    const h = document.createElement('h2');
    h.textContent = q[1][l];
    const p = document.createElement('p');
    p.textContent = q[2][l];
    const opts = document.createElement('div');
    opts.className = 'ac-opts';
    q[3].forEach((v, j) => {
      const b = document.createElement('button');
      b.textContent = lang === 'fr' ? v.replace(/(\d)\.(\d)/g, '$1,$2') : v;
      b.setAttribute('aria-pressed', String(answers[i] === j));
      b.onclick = () => {
        answers[i] = j;
        localStorage.setItem('signal-academy-v1', JSON.stringify(answers));
        render();
        document.getElementById('feedback-' + i).focus();
      };
      opts.append(b);
    });
    const feedback = document.createElement('p');
    feedback.id = 'feedback-' + i;
    feedback.tabIndex = -1;
    feedback.className = 'ac-feedback';
    feedback.setAttribute('role', 'status');
    if (answers[i] !== undefined)
      feedback.textContent =
        (answers[i] === q[4] ? tr('Correct. ', 'Correct. ') : tr('À revoir. ', 'Review. ')) +
        q[5][l];
    const link = document.createElement('a');
    link.href = q[0] === 'workbench' ? '../workbench/' : '../signal/' + q[0];
    link.textContent = tr('Vérifier dans le laboratoire ↗', 'Verify in the lab ↗');
    a.append(h, p, opts, feedback, link);
    $('lessons').append(a);
  });
}
for (const x of ['fr', 'en'])
  $(x).onclick = () => {
    lang = x;
    localStorage.setItem('signal-language', x);
    render();
    renderLabs();
  };
$('reset').onclick = () => {
  answers = {};
  localStorage.removeItem('signal-academy-v1');
  render();
};
let done = {};
try {
  done = JSON.parse(localStorage.getItem('signal-academy-labs-v1') || '{}') || {};
} catch {
  done = {}; // unreadable saved progress: start fresh
}
const el = (tag, className, text) => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
};
const list = (tag, items) => {
  const l = el(tag);
  for (const t of items) l.append(el('li', '', t));
  return l;
};
const block = (title, ...content) => {
  const d = el('div', 'ac-lab-block');
  d.append(el('h4', '', title), ...content);
  return d;
};
/** Practical labs grouped by level; texts in the page language. */
function renderLabs() {
  const l = lang === 'fr' ? 0 : 1,
    names = Object.fromEntries(catalog.map(m => [m.id, m.name[l]]));
  const count = labs.filter(x => done[x.id]).length;
  $('labs-score').textContent =
    count + ' / ' + labs.length + ' ' + tr('travaux pratiques terminés', 'labs completed');
  $('level-nav').setAttribute('aria-label', tr('Niveaux', 'Levels'));
  $('level-nav').replaceChildren(
    ...LEVELS.map((name, i) => {
      const a = el('a', '', name[l] + ' (' + labs.filter(x => x.level === i).length + ')');
      a.href = '#niveau-' + i;
      return a;
    })
  );
  $('labs').replaceChildren();
  LEVELS.forEach((name, level) => {
    const group = labs.filter(x => x.level === level);
    if (!group.length) return;
    const h = el('h3', 'ac-level', name[l]);
    h.id = 'niveau-' + level;
    $('labs').append(h);
    for (const lab of group) {
      const a = el('article', 'ac-lab');
      a.id = 'tp-' + lab.id;
      const links = el('p', 'ac-lab-links');
      links.append(tr('Expériences : ', 'Experiments: '));
      lab.experiments.forEach((id, i) => {
        const link = el('a', '', names[id] || id);
        link.href = '../signal/' + id;
        links.append(...(i ? [', ', link] : [link]));
      });
      const correction = el('details', 'ac-correction');
      correction.append(
        el('summary', '', tr('Correction détaillée', 'Detailed correction')),
        ...lab.correction.map(p => el('p', '', fill(p[l], lab, lang))),
        block(
          tr('Erreurs fréquentes', 'Frequent mistakes'),
          list(
            'ul',
            lab.mistakes.map(m => m[l])
          )
        )
      );
      const check = el('label', 'ac-done'),
        box = el('input');
      box.type = 'checkbox';
      box.checked = !!done[lab.id];
      box.onchange = () => {
        done[lab.id] = box.checked;
        localStorage.setItem('signal-academy-labs-v1', JSON.stringify(done));
        renderLabs();
        $('tp-' + lab.id)
          .querySelector('.ac-done input')
          .focus();
      };
      check.append(box, ' ' + tr('Travail pratique terminé', 'Lab completed'));
      a.append(
        el('h3', '', lab.title[l]),
        links,
        block(
          tr('Objectifs', 'Objectives'),
          list(
            'ul',
            lab.objectives.map(o => o[l])
          )
        ),
        block(tr('Contexte', 'Context'), el('p', '', lab.context[l])),
        block(
          tr('Démarche', 'Procedure'),
          list(
            'ol',
            lab.steps.map(o => o[l])
          )
        ),
        block(
          tr('Questions', 'Questions'),
          list(
            'ol',
            lab.questions.map(o => o[l])
          )
        ),
        block(tr('Prédire puis vérifier', 'Predict, then verify'), el('p', '', lab.predict[l])),
        correction,
        block(
          tr('Références', 'References'),
          list(
            'ul',
            lab.refs.map(k => bibliography[k])
          )
        ),
        check
      );
      $('labs').append(a);
    }
  });
}
render();
renderLabs();
