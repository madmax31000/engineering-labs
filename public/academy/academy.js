import { labs, fill } from './labs.js';
import { LEVELS } from '../signal/metadata.js';
import { bibliography } from '../signal/bibliography.js';
import { catalog } from '../signal/catalog.js'; // names only: the models are not needed here
import { questions, quizHTML, scoreText } from './quiz.js';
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
  // The static build already contains the French quiz. Keep its DOM and focus.
  if ($('lessons').dataset.lang !== lang) {
    $('lessons').innerHTML = quizHTML(lang);
    $('lessons').dataset.lang = lang;
  }
  const count = questions.filter((q, i) => answers[i] === q[4]).length;
  $('score').textContent = scoreText(count, lang);
  $('progress').value = count;
  questions.forEach((q, i) => {
    const node = $('feedback-' + i);
    for (const button of node.closest('article').querySelectorAll('[data-choice]')) {
      button.setAttribute('aria-pressed', String(answers[i] === Number(button.dataset.choice)));
    }
    const message =
      answers[i] === undefined
        ? ''
        : (answers[i] === q[4] ? 'Correct. ' : tr('À revoir. ', 'Review. ')) + q[5][l];
    if (node.textContent !== message) node.textContent = message;
  });
}
$('lessons').onclick = event => {
  const button = event.target.closest('[data-choice]');
  if (!button) return;
  const i = Number(button.closest('article').dataset.question);
  answers[i] = Number(button.dataset.choice);
  localStorage.setItem('signal-academy-v1', JSON.stringify(answers));
  render();
  $('feedback-' + i).focus();
};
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
  updateLabScore();
  function updateLabScore() {
    const count = labs.filter(x => done[x.id]).length;
    $('labs-score').textContent =
      count + ' / ' + labs.length + ' ' + tr('travaux pratiques terminés', 'labs completed');
  }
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
        updateLabScore();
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
