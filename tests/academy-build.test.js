import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { academyPage } from '../scripts/build.mjs';
import { questions, quizHTML, scoreText } from '../public/academy/quiz.js';

const template = readFileSync('public/academy/index.html', 'utf8');
test('academy: the built French quiz is usable as reading material before JavaScript loads', () => {
  const html = academyPage(template);
  assert.ok(html.includes('<div id="lessons" data-lang="fr">' + quizHTML('fr') + '</div>'));
  assert.ok(html.includes(scoreText(0, 'fr')));
  assert.equal(questions.length, 8);
  assert.equal(html.match(/class="ac-lesson"/g).length, 8);
  assert.throws(() => academyPage(template.replace('id="lessons"', 'id="gone"')), /slots/);
});
for (const lang of ['fr', 'en'])
  test('academy: all questions, choices and feedback targets in ' + lang, () => {
    const html = quizHTML(lang);
    const index = lang === 'fr' ? 0 : 1;
    assert.ok(html.includes(questions[0][2][index]));
    assert.equal(
      html.match(/data-choice=/g).length,
      questions.reduce((n, q) => n + q[3].length, 0)
    );
    for (const [i, q] of questions.entries()) {
      assert.ok(html.includes('id="feedback-' + i + '"'));
      assert.ok(html.includes('data-question="' + i + '"'));
      assert.ok(q[4] >= 0 && q[4] < q[3].length);
    }
  });
