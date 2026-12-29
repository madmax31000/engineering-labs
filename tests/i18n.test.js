// Translation guards: no untranslated labels, no French words in English formulas, uniform "vous".
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeModules } from '../public/signal/experiments.js';
import { mathSource } from '../public/signal/math-source.js';

const fr = makeModules((a, b) => a),
  en = makeModules((a, b) => b);
// Terms written identically in French and English technical usage.
const SHARED = new Set([
  '2 / max x²',
  '2 / E[x²]',
  'BIBO',
  'Bits',
  'Code',
  'E coefficients',
  'E signal',
  'Nyquist',
  'RMS',
  'RMSE',
  'SER',
  'SNR',
  'Segments',
  'Syndrome',
  'V RMS',
  'Variance',
  'fₛ,out',
  'Δf bins',
  'Approximations',
  'Chirp',
  'Constellation',
  'Convergence',
  'Reconstruction',
  'Signal',
  'bits',
  'bit',
  'position',
  'Stable',
  'μ',
  'Phase'
]);
const defaults = m => Object.fromEntries(m.fields.map(f => [f.key, f.value]));

test('every displayed word-label is translated or a shared technical term', () => {
  const missing = [];
  fr.forEach((m, i) => {
    const a = m.run(defaults(m)),
      b = en[i].run(defaults(m)),
      check = (x, y, where) => {
        if (
          typeof x === 'string' &&
          x === y &&
          /[A-Za-zÀ-ÿ]{3,}/.test(x) &&
          !SHARED.has(x) &&
          !/^[-\d]/.test(x)
        )
          missing.push(`${m.id} ${where}: ${x}`);
      };
    a.metrics.forEach((x, j) => check(x[0], b.metrics[j][0], 'metric'));
    a.plots.forEach((p, j) => {
      check(p.title, b.plots[j].title, 'title');
      check(p.opts?.xlabel, b.plots[j].opts?.xlabel, 'xlabel');
      check(p.opts?.ylabel, b.plots[j].opts?.ylabel, 'ylabel');
      if (p.legend && /[a-zé]{4,}/.test(p.legend)) check(p.legend, b.plots[j].legend, 'legend');
    });
  });
  assert.deepEqual(missing, []);
});
test('English formulas contain no French keywords; French ones keep them', () => {
  for (const m of fr)
    for (const f of m.math || []) {
      const e = mathSource(f, 'en').replace(/<[^>]+>/g, ' ');
      assert.ok(!/\b(si|sinon|cas complexe)\b/.test(e), m.id + ': ' + f);
    }
  assert.match(mathSource('x=1 si u<0.5', 'fr'), /<mtext>si<\/mtext>/);
});
test('French descriptions use the formal imperative (vous)', () => {
  const tu =
    /^(Décompose|Visualise|Sépare|Fais|Compare|Observe|Modifie|Explore|Ajoute|Choisis|Règle|Déplace) /;
  assert.deepEqual(
    fr.filter(m => tu.test(m.desc[0])).map(m => m.id),
    []
  );
});

test('static accessible names are French by default and carry their English variant', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of [
    'index.html',
    'signal/index.html',
    'workbench/index.html',
    'academy/index.html'
  ]) {
    const html = readFileSync(new URL('../public/' + f, import.meta.url), 'utf8').replace(
      /\s+/g,
      ' '
    );
    for (const [, attrs] of html.matchAll(/<[a-z]+ ([^>]*aria-label="[^"]*"[^>]*)>/g)) {
      const get = k => attrs.match(new RegExp(`(?:^| )${k}="([^"]*)"`))?.[1];
      // A label the page script never rewrites must be French; a translated one names both.
      if (get('data-label-fr') !== undefined) {
        assert.equal(get('aria-label'), get('data-label-fr'), f + ': ' + attrs);
        assert.ok(get('data-label-en'), f + ': missing data-label-en: ' + attrs);
      }
      assert.ok(
        !['Language', 'Experiments', 'Spectrogram', 'Power spectral density'].includes(
          get('aria-label')
        ),
        f + ': English accessible name on a French page: ' + attrs
      );
    }
  }
});
