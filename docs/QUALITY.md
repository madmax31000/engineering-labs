# Quality measurements — 1.0.0-rc.1

Measurements actually performed on the branch `signal-lab-v2`, on a local production build
(`npm run build && node scripts/serve.mjs --dist`, production headers replayed). These are **laboratory
measurements** on one Linux machine, not field data (the site collects no analytics by design).

## Automated suites

| Suite | Command | Result |
|---|---|---|
| Unit, integration and regression tests (Node) | `npm test` | 332/332 pass |
| Static analysis JS (ESLint 10, recommended rules + eqeqeq) | `npm run lint` | 0 finding |
| Static analysis Python (ruff, pyflakes rules) | `ruff check --select F,E9 scripts` | 0 finding |
| Formatting (Prettier 3.4.2) | `npm run format:check` | clean |
| Scientific validation | `python3 scripts/validate-science.py --check` | 82/82 models, 226/226 cases, 175,662 observations |
| Workbench / advanced validation | `validate-workbench.py`, `validate-advanced.py` | 34 and 19 scenarios pass |
| Targeted mutation testing | `npm run mutation` | 7/7 injected faults detected |
| End-to-end (headless Chrome, CDP) | `npm run e2e` | all checks pass: 82 experiment pages, routing, academy, workbench import/export/restore; 0 CSP violation, 0 console error |

## Performance (Lighthouse 12.3.0, mobile emulation with CPU throttling)

| Page | Performance | LCP | TBT | CLS |
|---|---|---|---|---|
| `/` before optimisation | 63 | 3.2 s | 2,760 ms | 0 |
| `/` after (catalogue + cached animation layer) | 99–100 | 1.5 s | 60–90 ms | 0 |
| `/signal/fourier` | 79 | 1.7 s | 900 ms | 0 |
| `/signal/rangedoppler` | 78 | 2.0 s | 860 ms | 0 |
| `/workbench/` | 86 | 2.3 s | 470 ms | 0 |
| `/academy/` | 91 | 2.0 s | 320 ms | 0 |

Re-measured on an idle machine: `/signal/fourier` 82–84 (TBT 630–680 ms), `/signal/rangedoppler` 78
(TBT 920–930 ms). Analysis (Chrome CPU profile and `Performance.getMetrics`, CPU ×4): script evaluation
of all models is small (≈ 50 ms); the cost is the first style/layout pass (≈ 1 s at ×4 for ~780 elements)
and the hero scene drawing (≈ 250 ms at ×4). Hiding MathML, the navigation, the hidden data tables, the
scene or the charts one at a time does not change the layout cost beyond run-to-run noise: it is a
distributed first-layout cost, partly environmental (headless Linux font resolution), with no single
fix. Chart sizes are now read in one pass before drawing (one layout per update instead of one per
chart); no measurable TBT change. LCP ≤ 2.5 s and CLS ≤ 0.1 hold on all measured pages.

**Interaction latency (proxy for INP):** for each of the 81 experiments with a slider, time from the
`input` event to the next frame (median of 5), desktop CPU without throttling: median 49 ms, maximum
140 ms (eye diagram), none above 200 ms, 4 above 100 ms (eye, rangedoppler, ber, roc). On a slow phone
these four may approach 200 ms.

**Workbench:** moving the analysis block on 524,288 samples recomputes in 19 ms instead of 418 ms
(memoised chain, Node measurement); the chain itself runs in a Web Worker.

## Accessibility

- axe-core 4.10.2, rule sets `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`, on 87 pages (82 experiments,
  landing, workbench, academy in FR and EN, catalogue, methodology): **0 violation** after fixes (header
  contrast 2.31 → 5.17:1, links underlined in text, focusable equation regions, 24 px targets).
- Lighthouse accessibility score 96–100 on the measured pages.
- Keyboard: every control is a native focusable element; e2e checks focusable controls on the lab page.
- `prefers-reduced-motion` stops the landing animation and the loading pulse.
- Not done: test with a real screen reader (NVDA, VoiceOver, Orca) and an independent WCAG audit. axe-core
  detects only part of WCAG criteria; this is not a conformance claim.

## Browsers

| Browser | Method | Result |
|---|---|---|
| Chromium (headless, CDP) | full e2e suite, axe, Lighthouse | pass |
| Firefox 153 ESR (headless, WebDriver BiDi) | all 82 experiment pages + landing, catalogue, workbench, academy | rendered (charts, MathML, metrics), 0 JavaScript error |
| Safari / WebKit | not available on the test machine (Linux) | **not tested** |
| Mobile | Chromium device emulation at 390 px | layout checked; no real device tested |

## Security

- Strict CSP (`default-src 'self'`, no `unsafe-inline`/`unsafe-eval`, `object-src 'none'`,
  `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `Permissions-Policy`, COOP, `nosniff`; verified locally
  with zero violations. Production headers are verified only after deployment.
- Parsers: strict WAV/CSV/JSON parsing; 20,000 mutated WAV files fuzzed in the audit (no crash); session
  JSON rejects unknown stage types including `__proto__`.
- No runtime dependency; development tools are run through pinned `npx`/`pip` versions.
