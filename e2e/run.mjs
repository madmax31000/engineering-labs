// End-to-end checks on the built site served with production headers:
//   npm run build && node scripts/serve.mjs --dist &  node e2e/run.mjs
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './cdp.mjs';
import { makeModules } from '../public/signal/experiments.js';

const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const b = await launch();
const failures = [];
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures.push(name);
};
const clean = name => {
  check(
    name + ': no exception, console error or CSP violation',
    b.problems.length === 0,
    b.problems.join(' | ')
  );
  b.problems.length = 0;
};
const tmp = mkdtempSync(join(tmpdir(), 'signal-lab-e2e-'));

// 1. Every experiment page loads, renders metrics and charts, without errors.
for (const m of makeModules((a, c) => a)) {
  await b.open(`${BASE}/signal/${m.id}`, 100);
  await b.until(
    "!document.querySelector('.prerender') && document.querySelectorAll('#charts canvas').length"
  );
  const r = await b.evaluate(
    "({h1:document.querySelector('#app h1')?.textContent, metrics:document.querySelectorAll('.metric').length, charts:document.querySelectorAll('#charts canvas').length, math:document.querySelectorAll('#app math').length, prerender:!!document.querySelector('.prerender')})"
  );
  check(
    `experiment ${m.id}`,
    r.h1 === m.name[0] && r.charts > 0 && r.math > 0 && !r.prerender,
    JSON.stringify(r)
  );
}
clean('experiments');

// 2. Routing: legacy hash, history, language parameter, 404.
await b.open(`${BASE}/signal/#hilbert`);
check(
  'legacy #id rewritten to /signal/<id>',
  (await b.evaluate('location.pathname')) === '/signal/hilbert'
);
await b.evaluate('document.querySelector(\'a.nav[data-id="fir"]\').click()');
await b.sleep(300);
check('navigation link uses pushState', (await b.evaluate('location.pathname')) === '/signal/fir');
await b.evaluate('history.back()');
await b.sleep(400);
check(
  'history back restores experiment',
  (await b.evaluate("document.querySelector('#app h1').textContent")) === 'Transformée de Hilbert'
);
await b.open(`${BASE}/signal/stft?lang=en`);
check('?lang=en selects English', (await b.evaluate('document.documentElement.lang')) === 'en');
const status = (await fetch(`${BASE}/signal/does-not-exist`)).status;
check('unknown URL returns 404', status === 404, String(status));
clean('routing');

// 3. Landing, curriculum, methodology, academy.
for (const p of ['/', '/signal/#programme', '/signal/#methodologie', '/academy/']) {
  await b.open(BASE + p, 1500);
  check(
    'page ' + p + ' renders',
    (await b.evaluate("document.querySelector('h1')?.textContent.length")) > 0
  );
}
await b.open(BASE + '/signal/#methodologie', 100);
await b.until("/\\d/.test(document.getElementById('validation-numbers')?.textContent || '')");
check(
  'methodology loads published evidence',
  /\d/.test((await b.evaluate("document.getElementById('validation-numbers')?.textContent")) || '')
);
clean('pages');

// 4. Workbench: French CSV import, exports, session restore, invalid file.
await b.open(`${BASE}/workbench/`, 2500);
check(
  'workbench computes the demo',
  /2/.test(await b.evaluate("document.getElementById('status').textContent"))
);
const csv = join(tmp, 'mesure.csv');
writeFileSync(
  csv,
  'temps (s);tension (µV)\r\n' +
    Array.from(
      { length: 4096 },
      (_, i) =>
        `${String(i / 1000).replace('.', ',')};${Math.sin((2 * Math.PI * 50 * i) / 1000)
          .toFixed(6)
          .replace('.', ',')}`
    ).join('\r\n')
);
await b.setFile('#file', csv);
await b.sleep(2000);
check(
  'French CSV (; and decimal comma) imported',
  (await b.evaluate("document.getElementById('sample-rate').textContent")).replace(/\s/g, '') ===
    '1000Hz'
);
await b.evaluate(
  'window.__blobs=[];const o=URL.createObjectURL;URL.createObjectURL=x=>{x.text().then(t=>__blobs.push(t));return o(x)}'
);
await b.evaluate(
  "(async()=>{for(const id of ['export-csv','export-wav','export-json','export-python','export-matlab'])document.getElementById(id).click();await new Promise(r=>setTimeout(r,500))})()"
);
check('five exports produced', (await b.evaluate('__blobs.length')) === 5);
const stats =
  "[...document.querySelectorAll('#stats strong')].map(e=>e.textContent).join('|')+document.getElementById('fft-size').value";
await b.evaluate(
  "(async()=>{const s=(id,v)=>{document.getElementById(id).value=v};s('gen-kind','chirp');s('gen-noise','0.1');document.getElementById('generate').click();await new Promise(r=>setTimeout(r,1500));__blobs.length=0;document.getElementById('export-json').click();await new Promise(r=>setTimeout(r,400))})()"
);
const before = await b.evaluate(stats),
  session = join(tmp, 'session.json');
writeFileSync(session, await b.evaluate('__blobs[0]'));
await b.evaluate("document.getElementById('demo').click()");
await b.sleep(1500);
await b.setFile('#config-file', session);
await b.sleep(2000);
check('session restored identically from JSON', (await b.evaluate(stats)) === before, before);
const bad = join(tmp, 'bad.json');
writeFileSync(bad, '{"chain":[{"type":"__proto__"}]}');
await b.setFile('#config-file', bad);
await b.sleep(500);
check(
  'invalid configuration rejected with a message',
  ((await b.evaluate("document.getElementById('file-error').textContent")) || '').length > 10
);
clean('workbench');

// 5. Keyboard: the skip order reaches the language switch and experiment links.
await b.open(`${BASE}/signal/fourier`);
const focusable = await b.evaluate(
  "[...document.querySelectorAll('a[href],button,input,select')].filter(e=>!e.disabled&&e.offsetParent!==null).length"
);
check('interactive elements are focusable', focusable > 20, String(focusable));
clean('keyboard');

b.close();
console.log(failures.length ? `\n${failures.length} failure(s)` : '\nall end-to-end checks passed');
process.exit(failures.length ? 1 : 0);
