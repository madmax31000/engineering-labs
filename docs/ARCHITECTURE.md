# Architecture

Signal Lab is a static site made of native ES modules. There is no framework, no bundler and no runtime
dependency; the build only copies `public/` and generates pages. All computation runs in the browser.

## Layout

| Path | Role |
|---|---|
| `public/index.html`, `public/signal/landing.js` | Landing page, chapter list, animated signal |
| `public/core/dsp.js` | DSP primitives: FFT/IFFT (in place), analytic signal, IIR filtering (direct form I), frequency response, RBJ biquads, windows, spectra |
| `public/core/plot.js` | Canvas plotting: lines, stems, dots, heatmaps; round 1-2-5 ticks (`niceTicks`), one label format per axis, decimal comma in French |
| `public/core/chart-data.js` | Text alternatives for each chart: `aria-label` summary and a visually hidden sampled data table |
| `public/core/scene.js` | Separated-plane view of a two-component signal with an inspection cursor (lab page) |
| `public/core/version.js` | Single version constant (`1.0.0-rc.1`) used by the UI and exports |
| `public/signal/experiments.js` | `makeModules(tr)`: assembles all experiments (its 6 base models, `extra.js`, `reference.js`, `research/`) |
| `public/signal/experiments.js` (6 base), `extra.js`, `reference.js` | The original 70 experiment models |
| `public/signal/models.js` | Shared model helpers: statistics, windows, DTFT, Monte Carlo utilities |
| `public/signal/research/{comms,estimation}.js` | 12 experiments added for 1.0.0 (channel/BER, radar, detection, estimation, filter design) |
| `public/signal/curriculum.js` | Chapters |
| `public/signal/metadata.js` | Level (5 levels), prerequisites and default references per experiment |
| `public/signal/bibliography.js` | Reference works, keyed |
| `public/signal/math-source.js`, `equations.js` | Formula source notation → semantic MathML (language-aware `text{fr\|en}`) |
| `public/signal/app.js` | Lab UI: routing, rendering, controls, methodology page reading `validation.json` |
| `public/workbench/engine.js` | WAV/CSV parsing and export, filter chain, statistics, spectra, envelopes, demo signal |
| `public/workbench/advanced.js` | Signal generator (seeded), time–frequency, Welch PSD, diagnostics, Python/MATLAB code export |
| `public/workbench/compute.js`, `worker.js` | Memoised computation run in a Web Worker |
| `public/workbench/config.js` | Strict parser for session restore (JSON report) |
| `public/workbench/serial.js`, `serial-acquisition.ino` | Web Serial capture and an Arduino Uno example sketch |
| `public/workbench/app.js` | Workbench UI, worker lifecycle (restart once after a crash), exports, report |
| `public/academy/` | Problems linked to experiments, progress in `localStorage` |
| `scripts/build.mjs` | Build: copy `public/` → `dist/`, one page per experiment, pre-rendered catalogue, `sitemap.xml` |
| `scripts/serve.mjs` | Local server sending the production headers read from `vercel.json`; `--dist` serves the build |
| `scripts/export-models.mjs`, `export-workbench.mjs` | Run the browser modules in Node and print their outputs as JSON |
| `scripts/validate-*.py`, `scripts/science/*.py` | Independent Python validation against NumPy/SciPy and closed forms |
| `scripts/traceability.mjs`, `references.mjs` | Generate `docs/TRACEABILITY.md` and `docs/REFERENCES.md` |
| `tests/` | `node --test` suites |
| `e2e/` | Dependency-free Chrome DevTools Protocol client and end-to-end checks |

## Experiment module

Every experiment is a plain object:

```js
{ id, chapter, icon, name: [fr, en], desc: [fr, en],
  fields,            // sliders {key, fr, en, min, max, step, value, unit} or choices {key, fr, en, options, value}
  math,              // formula sources (optional: otherwise equations.js provides MathML by id)
  theory: [fr, en],  // hypotheses and limits
  run(state),        // pure function → { metrics: [[label, value]], plots: [{ title, legend, series, opts }] }
  stress, refs }     // optional: extra validation states; bibliography keys
```

`run` is pure and deterministic (seeded random generators), so the same function is executed by the
browser, the unit tests and the Python validators (through `export-models.mjs`).

## Lab routing

Each experiment has the URL `/signal/<id>`. The build writes `dist/signal/<id>.html` with its own title,
description, canonical URL, Open Graph URL, `hreflang` alternates (`?lang=en`) and pre-rendered content
(equations as MathML, hypotheses, references) for crawlers and readers without JavaScript; Vercel serves it
as `/signal/<id>` (`cleanUrls`). These pages are at the same depth as `/signal/`, so relative asset paths
are unchanged. In the page, `app.js` reads the id from the path, navigates with `history.pushState`,
handles `popstate`, and rewrites legacy links `/signal/#<id>` to `/signal/<id>`. `#programme` and
`#methodologie` remain hash views.

```mermaid
flowchart LR
  P[public/] -->|copy| D[dist/]
  M[makeModules] --> B[scripts/build.mjs]
  T[public/signal/index.html] --> B
  B -->|82 pages| D1[dist/signal/&lt;id&gt;.html]
  B --> D2[dist/signal/index.html: catalogue]
  B --> D3[dist/sitemap.xml]
  D --> V[Vercel static hosting, cleanUrls, headers]
```

## Workbench data flow

```mermaid
flowchart LR
  F[WAV / CSV file] --> E[engine.readWav / readCsv: strict parsing]
  G[generator, seed 42] --> S[source]
  E --> S
  R[JSON report] --> C[config.parseConfig] --> S
  S -->|postMessage| W[worker.js → compute.js]
  W -->|memoised: chain output, spectrograms, diagnostics, statistics| W
  W -->|spectra + waveforms for the analysis block| U[app.js: charts, stats, report]
  U --> X[exports: CSV, WAV float32, JSON, Python, MATLAB/Octave, print]
```

The worker keeps one cached value per slot (output, spectrograms, diagnostics, statistics), keyed by source
identity and settings; moving the analysis block or changing the FFT size only recomputes the two spectra
and waveforms. Each response carries the request id and stale responses are ignored. After a crash the
worker is recreated and the request retried once; a second consecutive crash is reported.

## Validation pipeline

```mermaid
flowchart LR
  JS[browser modules] --> EX[export-models.mjs: defaults, stress cases, every option]
  EX -->|JSON| PY[validate-science.py + scripts/science/*.py]
  NP[NumPy / SciPy / closed forms] --> PY
  PY -->|levels L1–L4, errors, tolerances| EV[public/signal/validation.json]
  EV --> UI[Methodology page]
  EV --> TR[docs/TRACEABILITY.md]
```

The validators fail on any mismatch and on any option value offered by the UI that no case covers.
`--check` verifies without rewriting the evidence (used in CI).

## Continuous integration

`.github/workflows/ci.yml`, token limited to `contents: read`, actions pinned by commit SHA:

- **tests**: `npm test`, `npm run build`, `npm run format:check`, `npm run lint`.
- **science**: Python 3.12 with `requirements.txt` (numpy 2.2.4, scipy 1.15.3) and `requirements-dev.txt`
  (ruff); `ruff check --select F,E9 scripts`; the three validators with `--check`.
- **e2e**: build, serve `dist/` with production headers, run `e2e/run.mjs` in headless Chrome.

## Security headers

Set in `vercel.json` and replayed locally by `scripts/serve.mjs`: `Content-Security-Policy`
(`default-src 'self'`, `script-src 'self'`, `style-src 'self'`, `object-src 'none'`, `base-uri 'none'`,
`form-action 'none'`, `frame-ancestors 'none'`, …), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (`serial=(self)`, camera,
microphone, geolocation, usb, payment and browsing-topics disabled), `Cross-Origin-Opener-Policy:
same-origin`. The markup has no inline script, inline style or event-handler attribute (guarded by
`tests/site.test.js`).
