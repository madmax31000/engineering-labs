# Quality measurements — 1.0.0-rc.1

Measurements actually performed on the branch `signal-lab-v2`, on a local production build
(`npm run build && node scripts/serve.mjs --dist`, production headers replayed). These are **laboratory
measurements** on one Linux machine, not field data (the site collects no analytics by design).
Last full run: December 29, 2026.

## Automated suites

| Suite | Command | Result |
|---|---|---|
| Unit, integration and regression tests (Node) | `npm test` | 342/342 pass |
| Validator unit tests (Python) | `python -W error -m unittest discover -s scripts/tests` | 8/8 pass |
| Static analysis JS (ESLint 10, recommended rules + eqeqeq) | `npm run lint` | 0 finding |
| Static analysis Python (ruff, pyflakes rules) | `ruff check --select F,E9 scripts` | 0 finding |
| Formatting (Prettier 3.4.2) | `npm run format:check` | clean |
| Scientific validation | `python -W error scripts/validate-science.py --check` | 82/82 models, 226/226 cases, 177,581 observations |
| Workbench / advanced validation | `validate-workbench.py`, `validate-advanced.py` (`-W error --check`) | 34/34 and 19/19 scenarios |
| Mutation testing of the validators | `node scripts/mutation.mjs` | baseline passes; 17/17 injected faults detected |
| End-to-end (headless Chromium, CDP) | `npm run e2e` | all checks pass (see below); 0 CSP violation, 0 console error |

**End-to-end content:** every experiment page hydrates (charts drawn, data tables filled, metrics equal
to the model's, French formatting); on all 82 pages the first drawing comes from the Web Worker, the
pre-rendered DOM is kept (same nodes) and the result equals a main-thread redraw of the same state
(pixels, text summaries, tables); no worker fallback warning; heatmap colours pixel-identical to the
`hsl()` reference; routing (legacy hash, history, `?lang=`, 404); landing, curriculum, methodology,
academy; workbench French CSV import, exports, session restore, invalid file; keyboard order.

**Functional sweep (Chromium, CDP, scripted):** every control of every experiment set to another value
(390 changes in French and English), metrics compared with the model for the new state, charts and
tables checked, then reset: 0 defect. Layout at 390, 768 and 1440 px on 87 pages (82 experiments,
landing, academy, workbench, catalogue, methodology): no horizontal overflow outside the scrollable
equation regions, no chart smaller than 200 × 100 px.

## Performance (Lighthouse 12.3.0, mobile, simulated throttling)

Full per-page table: [PERFORMANCE.md](PERFORMANCE.md) (3 runs per page, medians and extremes, before
= commit `b5ae5b9`).

| Pages | Before (b5ae5b9) | After |
|---|---|---|
| 82 experiment pages meeting TBT < 200 ms, LCP ≤ 2.5 s, CLS ≤ 0.1 | 0/82 | **82/82** |
| Median of per-page TBT medians | 339 ms | 96 ms |
| Worst per-page TBT median | 683 ms (rangedoppler) | 176 ms (qam256) |
| Worst per-page LCP median | — | 2.13 s |
| Worst CLS | — | 0 |
| `/signal/` (catalogue entry, default experiment) | 617 ms | 96 ms |
| `/` landing | 60 ms | 61 ms |
| `/workbench/` | 303 ms | **281 ms (target missed)** |
| `/academy/` | 292 ms | **253 ms (target missed)** |

What changed (architecture in [ARCHITECTURE.md](ARCHITECTURE.md#pre-render-and-hydration-experiment-pages)):
full pre-render of every experiment page with the browser's templates, then hydration without rebuilding
the DOM; model code split in five groups loaded on demand; first computation in a Web Worker; charts
drawn one step per task (axes, then each series, heatmaps in blocks of 1,024 cells); data tables inserted
one element per frame; `/signal/` pre-renders the default experiment it shows; the academy reads names
from the catalogue instead of loading all models; the workbench draws a new result one chart per task.
Tried and rejected: drawing heatmaps through one `ImageData` (up to 33 % of pixels differed), and
`content-visibility` (TBT gain, but CLS 0.33 on experiment pages and 0.31 on the academy).

**Interaction latency (proxy for INP):** for each of the 81 experiments with a slider, time from the
`input` event to the second animation frame after it (median of 5 alternating min/max values), desktop
CPU without throttling: median 28 ms, maximum 133 ms (eye diagram), 1 above 100 ms, none above 200 ms.
(The previous measurement, median 49 ms and maximum 140 ms, used a similar but not identical script.)
On a slow phone the slowest experiments may approach 200 ms.

**Workbench:** moving the analysis block on 524,288 samples recomputes in 19 ms instead of 418 ms
(memoised chain, Node measurement); the chain itself runs in a Web Worker.

## Accessibility

- axe-core 4.x, rule sets `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`, at 1440 × 1000 and 390 × 844
  (mobile emulation): 89 pages (82 experiments, landing, academy, workbench, catalogue, methodology,
  404, English catalogue) and 83 English lab pages (82 experiments and the catalogue), i.e. 344 page
  analyses:
  **0 violation**. This run found and fixed two WCAG 2.2 target-size failures (lab back link, academy
  level links: now at least 24 px tall).
- Static accessible names are French by default and switch with the language (`Langue`/`Language`,
  `Expériences`/`Experiments`, workbench spectrogram and PSD); a test guards it.
- Keyboard: every control is a native focusable element; e2e checks focusable controls on the lab page.
- `prefers-reduced-motion` stops the landing animation and the loading pulse.
- Not done: test with a real screen reader (NVDA, VoiceOver, Orca) and an independent WCAG audit. axe-core
  detects only part of WCAG criteria; this is not a conformance claim.

## Browsers

| Browser | Method | Result |
|---|---|---|
| Chromium (headless, CDP) | full e2e suite, functional sweep, axe, Lighthouse | pass |
| Firefox 153.8 ESR (headless, WebDriver BiDi, scripted) | 82 experiment pages: hydration complete, charts drawn, tables filled, metrics equal to the model; English page; slider interaction; landing, catalogue, methodology, academy, workbench, 404 | pass, 0 JavaScript or console error/warning |
| Safari / WebKit | not available on the test machine (Linux) | **not tested** |
| Mobile and tablet | Chromium device emulation at 390 and 768 px | layout checked; no real device tested |

## Security

- Strict CSP (`default-src 'self'`, no `unsafe-inline`/`unsafe-eval`, `object-src 'none'`,
  `frame-ancestors 'none'`; workers allowed from `'self'` only), `X-Frame-Options: DENY`,
  `Permissions-Policy`, COOP, `nosniff`; verified locally with zero violations. Production headers are
  verified only after deployment.
- Parsers: strict WAV/CSV/JSON parsing; 20,000 mutated WAV files fuzzed in the audit (no crash); session
  JSON rejects unknown stage types including `__proto__`.
- No runtime dependency; development tools are run through pinned `npx`/`pip` versions.
