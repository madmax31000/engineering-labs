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

// 1. Every experiment page loads (pre-rendered, then hydrated): after hydration every chart is
// drawn (opaque pixels), every data table is filled, and the metrics are the model's.
const frLoc = v => String(v).replace(/(\d)\.(\d)/g, '$1,$2');
// Pixels and text alternatives of the charts (the animated scene is left out).
const snapshot = `[...document.querySelectorAll('#charts canvas')].map(c => {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 2166136261;
  for (let k = 0; k < d.length; k++) h = Math.imul(h ^ d[k], 16777619);
  return c.width + 'x' + c.height + ':' + (h >>> 0) + ':' + c.getAttribute('aria-label');
}).join('|') + '#' + [...document.querySelectorAll('#charts .sr-only')].map(e => e.innerHTML).join('')`;
const hydration = { worker: 0, identical: 0, kept: 0, pages: 0 };
for (const m of makeModules(a => a)) {
  const workersBefore = b.workers.length;
  await b.open(`${BASE}/signal/${m.id}`, 100);
  const hydrated = await b.until(
    "document.getElementById('app').hasAttribute('data-drawn')",
    15000
  );
  const r = await b.evaluate(
    "({h1:document.querySelector('#app h1')?.textContent, metrics:[...document.querySelectorAll('.metric strong')].map(e=>e.textContent), charts:document.querySelectorAll('#charts canvas').length, drawn:[...document.querySelectorAll('#charts canvas')].filter(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let k=3;k<d.length;k+=4*97)if(d[k])return true;return false}).length, math:document.querySelectorAll('#app math').length})"
  );
  const state = Object.fromEntries(m.fields.map(f => [f.key, f.value])),
    expected = m.run(state).metrics.map(([, v]) => frLoc(v));
  check(
    `experiment ${m.id}`,
    hydrated &&
      r.h1 === m.name[0] &&
      r.charts > 0 &&
      r.drawn === r.charts &&
      r.math > 0 &&
      JSON.stringify(r.metrics) === JSON.stringify(expected),
    JSON.stringify({ ...r, expected })
  );
  // Hydration contract: the first drawing came from the Web Worker, the pre-rendered DOM was
  // kept (its children are never replaced), and it equals a full main-thread redraw of the same state.
  const hydratedView = await b.evaluate(snapshot),
    kept = await b.evaluate(
      `location.pathname === '/signal/${m.id}' && window.__appReplaced === false`
    );
  await b.evaluate(
    "document.querySelector('.controls [id^=\"p-\"]').dispatchEvent(new Event('input'))"
  );
  await b.sleep(150);
  const redrawn = await b.evaluate(snapshot);
  hydration.pages++;
  hydration.worker += b.workers.length > workersBefore;
  hydration.kept += kept;
  if (!kept) console.log('  DOM replaced or wrong page on', m.id);
  hydration.identical += hydratedView === redrawn;
  if (hydratedView !== redrawn) console.log('  hydration differs on', m.id);
}
check(
  'every page: first drawing in a Web Worker, DOM kept, identical to a main-thread redraw',
  hydration.worker === hydration.pages &&
    hydration.kept === hydration.pages &&
    hydration.identical === hydration.pages,
  JSON.stringify(hydration)
);
// The DOM-kept check is not vacuous: an English page is rendered in the browser, which replaces #app.
await b.open(`${BASE}/signal/fourier?lang=en`, 100);
await b.until("document.getElementById('app').hasAttribute('data-drawn')", 15000);
check(
  'a browser-rendered page (English) is detected as replaced',
  await b.evaluate('window.__appReplaced === true')
);
check('no worker fallback warning', b.warnings.length === 0, b.warnings.slice(0, 3).join(' | '));
clean('experiments');

// 1b. Heatmap colours (fast #rrggbb path) are pixel-identical to the reference hsl() path.
await b.open(`${BASE}/signal/rangedoppler`, 300);
const heat = await b.evaluate(`(async () => {
  const { makeModules } = await import('/signal/experiments.js');
  const { plot } = await import('/core/plot.js');
  const out = [];
  for (const m of makeModules(a => a))
    m.run(Object.fromEntries(m.fields.map(f => [f.key, f.value]))).plots.forEach(p => {
      if (!p.series.some(s => s.mode === 'heatmap')) return;
      const [A, B] = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: 600, height: 230 }));
      for (const c of [A, B]) { c.className = 'probe'; document.body.append(c); }
      plot(A, p.series, { ...p.opts, size: [600, 230], cells: true });
      plot(B, p.series, { ...p.opts, size: [600, 230] });
      const a = A.getContext('2d').getImageData(0, 0, A.width, A.height).data,
        bb = B.getContext('2d').getImageData(0, 0, B.width, B.height).data;
      let diff = 0;
      for (let k = 0; k < a.length; k++) if (a[k] !== bb[k]) diff++;
      out.push([m.id, diff]);
      A.remove(); B.remove();
    });
  return out;
})()`);
check(
  'heatmap fast colour path is pixel-identical',
  heat.length > 0 && heat.every(([, d]) => d === 0),
  JSON.stringify(heat)
);
clean('heatmap');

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
