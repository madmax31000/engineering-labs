# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/). The first public version is **1.0.0**.
Labels used earlier in the Git history (v0.1.0 … v1.3, 2.0) are internal development stages.

## [1.0.0] — 2026-12-29

### Added
- MIT licence, included in the repository and the static build.
- Twelve experiments with independent benchmarks: BER vs Eb/N₀ (BPSK, QPSK, 16-QAM), raised-cosine and
  root-raised-cosine pulses, channel equalization (ZF, MMSE, LMS), second-order PLL, FMCW range–Doppler map,
  cell-averaging CFAR, RLS vs LMS, Butterworth design by bilinear transform, polyphase rational resampling,
  linear prediction (Levinson–Durbin), DTMF detection with Goertzel, detection and ROC curves. Two chapters:
  *Channel, BER & equalization* and *Detection & estimation* (82 experiments in total).
- One indexable URL per experiment, `/signal/<id>`, generated at build with its own title, description,
  canonical URL, `hreflang` alternates and pre-rendered content; generated `sitemap.xml`; 404 page;
  `?lang=en|fr` URL parameter. Legacy `/signal/#<id>` links are rewritten.
- Pedagogical metadata: five levels, prerequisite links and references for every experiment; bibliography
  of published works.
- Traceability matrix (`docs/TRACEABILITY.md`) and references list (`docs/REFERENCES.md`), both generated.
- Evidence levels L1–L4 for every validation check; the validators fail on any UI option value without a case.
- Workbench: restore a session (chain, settings, generator) from its JSON report, with strict parsing;
  incremental computation in the Web Worker (moving the analysis block: 19 ms instead of 418 ms for
  524,288 samples, measured in Node); worker restart after a crash; loading state; French CSV import
  (decimal comma with `;` or tab separators).
- Text alternatives for every chart (summary and sampled data table).
- Academy: 16 practical labs over five levels with verified corrections.
- Targeted mutation testing of the validators (`npm run mutation`, in CI); quality report `docs/QUALITY.md`.

### Counter-audit and performance (after the external counter-audit of fb5bd5f)
- Validators: complex comparisons keep their imaginary part; empty comparisons, shape mismatches,
  truncated result lists and cases that execute no check now fail; `zip(strict=True)`; all validators run
  with `python -W error`. 8 Python unit tests (`scripts/tests/`).
- Mutation testing: baseline must pass first (a missing interpreter exits 2 and counts nothing);
  17 injected faults (7 earlier, 3 counter-audit defects, 2 vacuous-pass cases, 5 for the former L3
  models), each with its expected failure signature.
- Independent L1/L2 paths for compressor, epicycles, quantization, reconstruct and step: no experiment
  rests on L3 as its strongest evidence any more (L1 54, L2 28, L3 0, L4 0; 177,581 observations).
- Experiment pages are fully pre-rendered at build with the browser's own templates (`views.js`) and
  hydrated; models are code-split per group and loaded lazily; the first computation runs in a Web Worker;
  charts and data tables are drawn progressively (exact heatmap colours from a cached table). `/signal/`
  pre-renders the default experiment it shows; the academy reads names from the catalogue instead of
  loading every model; the workbench draws a new result one chart per task. In the first mobile Lighthouse campaign, 81/82 experiment pages met all targets on three runs.
  Range-Doppler also met the targets after three further runs. Median TBT across pages fell from
  339 to 96 ms. See `docs/PERFORMANCE.md` for the campaign protocol.
- Accessibility and translation: 24 px minimum target for the lab back link and the academy level links
  (WCAG 2.2 2.5.8); static accessible names (`Langue`, `Expériences`, workbench spectrogram and PSD) are
  French by default and switch with the language (guarded by a test); the pre-rendered chart summaries are
  replaced after hydration by the values computed in the browser (floating-point noise can differ between
  engines).

### Second counter-audit (of fd3090d)
- Science validator: reviewed inventory of the 82 models and 229 cases; a missing or unexpected entry fails.
- Advanced validator: the SciPy reference uses the requested FFT size, and the STFT geometry is checked.
- eye, autocorrelation and matched are validated with their default noise, regenerated in Python; the
  noise-free states remain as extra cases (229 cases, 180,270 observations; 282 scenarios and 519,686
  observations over the three suites).
- Mutation testing: 22 injected faults (17 before; 2 for the counter-audit defects, 3 for the default noise).
- No change to the site's models or interface; the published evidence (`validation.json`) is regenerated.

### Academy and workbench follow-up (9c6a1f7)
- Pre-render the eight French quiz questions, preserve answer focus and keep corrections open when
  learners mark a practical exercise as complete. Increase mobile navigation touch targets.
- Split chart rendering between series and spectrogram batches. The four demo charts matched their
  previous pixels in Chromium at 390 and 1440 px, in both languages.
- In a separate local mobile Lighthouse 12.3.0 run (Chromium 158, three runs per page), the academy
  maximum CLS fell from 0.305 to 0. Median TBT was 0 ms on both builds for the academy and fell from
  4.5 to 0.5 ms for the workbench. The original machine's higher TBT was not reproduced.

### Changed
- Lab page uses the shared site header; mobile navigation folded behind a toggle.
- Landing page: lightweight generated catalogue and cached animation layer (Lighthouse mobile performance
  63 → 99, TBT 2,760 → 60–90 ms).
- Formula typography: literal braces, calligraphic Hilbert operator ℋ{x}, spacing around words.

### Fixed
- axe-core WCAG 2.2 A/AA findings (contrast, links in text, keyboard-scrollable equations, target size).
- Strict security headers (CSP without `unsafe-inline`, `frame-ancestors 'none'`, Permissions-Policy, COOP),
  replayed by the local server; favicon, Open Graph metadata, `robots.txt`.
- CI: NumPy/SciPy validations with pinned versions (`--check`), Prettier, ESLint, ruff, end-to-end suite in
  headless Chrome; actions pinned by SHA.
- Documentation: user guide, architecture, development guide, limitations, expert review dossier,
  contributing and security policies, issue templates.

### Changed
- Models that displayed predetermined results now compute them (Hilbert transform, SSB, envelope detector,
  equalizer, pole–zero stability, LMS stability bound, BIBO stability); circular validation checks replaced
  by independent references.
- Analysis windows are periodic (SciPy convention) in experiments, STFT, Welch and workbench FFT.
- Round 1-2-5 axis ticks; French decimal comma in metrics, axes and answers; translations completed (formal
  “vous”, *if/otherwise* in English formulas).
- FFT sizes longer than the signal are disabled (2048 and 8192 added so the effective size is unchanged).
- Version numbering: 1.0.0.

### Fixed
- Float WAV export now writes the 18-byte `fmt` chunk with `cbSize = 0`; Python/MATLAB export writes the
  moving-average length as a number.
- Overlapping time labels in the landing animation; formula rendering of `abs(…)`; Doppler convention
  (closing velocity); dead code and lint findings.

## Internal development stages (before 1.0.0-rc.1)

All dated 2026-12-28 on `main`:
- *v0.1.0–v0.3.0*: bilingual DSP experiments, scientific workspace, curriculum and MathML.
- *v1.0.0 (internal)*: 70 live experiments.
- *Validation stage*: 112 scientific benchmark cases against NumPy/SciPy.
- *v1.2–v1.3*: real-signal WAV/CSV workbench, numerical validation, advanced analysis, serial acquisition,
  academy problems.
