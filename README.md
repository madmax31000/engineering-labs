# Signal Lab

Signal Lab is an independent, bilingual (French / English) interactive laboratory for signal processing,
telecommunications and radar, by Mehdi Abdelhak. It runs entirely in the browser: no account, no tracking,
no server-side computation, no paid dependency. Version: **1.0.0-rc.1** (release candidate for the first
public release, v1.0.0).

> **En bref (FR)** — Laboratoire interactif de traitement du signal : 82 expériences en 13 chapitres, du
> niveau découverte au niveau avancé, et un atelier qui traite vos fichiers WAV/CSV localement. Chaque
> résultat affiché est recalculé et comparé à NumPy/SciPy ou à une solution analytique ; les preuves sont
> publiées. Voir le [guide utilisateur](docs/USER_GUIDE.md).

## What it contains

**82 experiments** in 13 chapters, each with live parameters, computed metrics, charts with a text
alternative, semantic MathML equations, stated hypotheses and limits, a level, prerequisite links and
references. Each experiment has its own URL, `/signal/<id>`.

| Chapter | Experiments |
|---|---|
| Fundamentals (8) | sine, phasor, energy, standard, step, symmetry, exponential, complexmix |
| Frequency analysis (8) | fourier, series, window, ctft, stft, epicycles, dft, zeropad |
| Digitization (7) | sampling, quantization, pcm, reconstruct, upsample, decimation, polyphase |
| Filtering (10) | filters, fir, bandpass, notch, butterworth, chebyshev, adaptive, movingavg, rls, bilinear |
| Linear systems (5) | convolution, stepresponse, stability, invariance, superposition |
| Advanced transforms (5) | polezero, laplace, ztransform, haar, hilbert |
| Analog modulation (5) | modulation, pm, dsb, ssb, envelope |
| Digital modulation (8) | qam, ofdm, ask, fsk, bpsk, qam256, eye, hamming |
| Noise & estimation (7) | correlation, noise, autocorrelation, wiener, kalman, psd, montecarlo |
| Audio DSP (6) | equalizer, denoise, pitch, compressor, audiofft, goertzel |
| Radar & radio (6) | doppler, chirp, fmcw, beamforming, matched, rangedoppler |
| Channel, BER & equalization (4) | ber, raisedcosine, equalization, pll |
| Detection & estimation (3) | cfar, lpc, roc |

Levels: Discovery 9, Fundamentals 17, Intermediate 34, Engineer 19, Advanced 3 (`public/signal/metadata.js`).

**Workbench** (`/workbench/`): import WAV (PCM 8/16/24/32-bit, float32, mono/stereo) or CSV (value-only,
time/value with `,` `;` or tab separators, decimal comma with `;` or tab), or generate a reproducible
synthetic signal (fixed seed); build a reorderable chain of up to 12 stages (low-/high-/band-pass, notch,
moving average, gain, DC removal, peak normalization); inspect any node; time view, FFT, spectrogram,
Welch-type PSD, statistics and descriptive diagnostics; export CSV, float32 WAV, JSON, Python/SciPy and
MATLAB/Octave code; restore a session from its JSON report; print a report; optional Web Serial capture.
Limits: 524,288 samples per channel, 32 MiB per file. Nothing leaves the browser.

**Academy** (`/academy/`): 16 practical labs (TP) over five levels — statement, steps in the experiments, predict-then-verify, detailed correction, frequent mistakes, references; every number in a correction is recomputed by the test suite — plus eight quick questions; progress stored locally.

## Evidence (numerical verification)

Figures from the published evidence files at the current commit:

| Suite | Scope | Result |
|---|---|---|
| `scripts/validate-science.py` → [`public/signal/validation.json`](public/signal/validation.json) | every experiment, defaults, stress cases and every UI option value | 82/82 models, 226/226 cases, 177,581 observations |
| `scripts/validate-workbench.py` → [`public/workbench/validation.json`](public/workbench/validation.json) | filters, spectra, file interchange (WAV, CSV incl. French CSV) | 34/34 scenarios, 261,256 observations |
| `scripts/validate-advanced.py` → [`public/workbench/advanced-validation.json`](public/workbench/advanced-validation.json) | spectrogram, Welch, executed Python export | 19/19 scenarios, 78,160 observations |
| **Total** | | **279 scenarios, 516,997 observations** (NumPy 2.2.4, SciPy 1.15.3, PyWavelets 1.8.0) |

Every check carries an evidence level: **L1** a NumPy/SciPy routine computes the quantity from the inputs;
**L2** closed form, quadrature or theory reached by a different computational path; **L3** the same
published algorithm re-coded in Python (detects coding errors, not modelling errors); **L4** property only.
Checks by level: L1 458, L2 519, L3 119, L4 53. Strongest level per model: L1 54, L2 28, L3 0, L4 0.
Per-experiment detail: [traceability matrix](docs/TRACEABILITY.md).

This is numerical verification of idealized educational models. It is **not** experimental validation,
instrument calibration, certification or peer review. No person or institution has reviewed or endorsed
the project so far; independent review is invited ([expert review dossier](docs/EXPERT-REVIEW.md)).

## Reproduce

```bash
npm test                                   # JavaScript unit, regression and integration tests (node --test)
npm run lint && npm run format:check       # ESLint (recommended rules) and Prettier
npm run build                              # static site in dist/, one page per experiment, sitemap
python3 -m pip install -r requirements.txt # numpy==2.2.4, scipy==1.15.3
python3 scripts/validate-science.py --check
python3 scripts/validate-workbench.py --check
python3 scripts/validate-advanced.py --check
node scripts/serve.mjs --dist &            # http://127.0.0.1:4173 with the production headers
npm run e2e                                # headless Chrome/Chromium end-to-end checks
```

Node.js ≥ 20 (Node 20 needs `node --experimental-websocket e2e/run.mjs` for the end-to-end suite; Node 22
has `WebSocket` built in). `--check` verifies without rewriting the published evidence; without it the
validators regenerate the JSON files. GitHub Actions runs all of the above (`.github/workflows/ci.yml`).

## Architecture

Static ES modules, no runtime dependency. `public/core/` (DSP, plotting, chart text alternatives),
`public/signal/` (experiment models, routing, curriculum, metadata, bibliography), `public/workbench/`
(file engine, memoised computation in a Web Worker, configuration, exports, serial), `scripts/`
(build, local server, model export, Python validators), `tests/`, `e2e/`. Details:
[ARCHITECTURE](docs/ARCHITECTURE.md). Security: strict Content-Security-Policy and related headers in
`vercel.json` ([SECURITY](SECURITY.md)).

## Documentation

[User guide](docs/USER_GUIDE.md) · [Architecture](docs/ARCHITECTURE.md) · [Development](docs/DEVELOPMENT.md) ·
[Validation methodology](docs/VALIDATION.md) · [Traceability matrix](docs/TRACEABILITY.md) ·
[References](docs/REFERENCES.md) · [Limitations](docs/LIMITATIONS.md) · [Quality measurements](docs/QUALITY.md) · [Performance per page](docs/PERFORMANCE.md) · [Release report rc.1](docs/RELEASE-REPORT-1.0.0-rc.1.md) · [Expert review](docs/EXPERT-REVIEW.md) ·
[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## Development note

Development used AI coding assistants. Every displayed result is checked by the automated suites described
above, and the limits of that checking are documented in [LIMITATIONS](docs/LIMITATIONS.md). Independent
expert review is invited: see [EXPERT-REVIEW](docs/EXPERT-REVIEW.md).

## Licence

Licence: to be decided by the owner. No licence file is published yet.
