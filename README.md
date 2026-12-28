# Signal Lab — Mehdi Abdelhak
A standalone bilingual interactive mathematics and signal processing laboratory. Explore 70 computational models across 11 subject areas, including Fourier analysis, sampling, filtering, modulation, estimation and radar. No account, external runtime API or paid dependency.

## Reproduce the results
```bash
npm test                       # JS regression, exactness and smoke tests
npm run build
npm run dev                    # http://127.0.0.1:4173/
python3 -m pip install numpy scipy
npm run validate:science       # independent NumPy/SciPy/analytical benchmarks
```
Node.js 20+; Python and scientific packages are required only for the validation script, not the static website.

**Numerical verification:** 70/70 models, 147/147 scenarios, 94,624 scalar numerical checks, including every option value offered by the interface. Each check is tagged with an evidence level — L1 external NumPy/SciPy routine, L2 independent analytic result (closed form, quadrature, theory), L3 independent re-implementation of the same algorithm, L4 property only. Strongest level per model: L1 39, L2 20, L3 9, L4 2. The [scientific evidence](public/signal/validation.json) includes observed errors, tolerances, levels and library versions. See [methodology and limitations](docs/VALIDATION.md). These are idealized educational simulations: numerical verification only, no experimental validation, no external peer review.

## Architecture
- `public/index.html`: standalone landing page and animated signal.
- `public/signal/`: bilingual experiments, MathML, curriculum, validation evidence and responsive UI.
- `public/core/`: calculation and plotting functions.
- `scripts/validate-science.py`: independent numerical benchmarks.
- `tests/`: automated JS regressions.

Static output: `dist/`. Deploy with the included Vercel configuration, on a free plan if eligible. The site has no tracking. The project is AI-assisted; authorship, models and assumptions should be reviewed before professional presentation.

## Real-signal workbench (v1.2)
Open `/workbench/` to load a WAV or CSV measurement and apply a reorderable, bypassable chain of up to 12 stages: low-pass, high-pass, band-pass, notch, moving average, gain, DC removal, peak normalization. A Web Worker computes the results locally. Time views preserve narrow peaks with min/max decimation. FFT block and window are selectable. Export a comparison CSV, mono float32 WAV, or JSON processing metadata. No file leaves the browser.

WAV: PCM 8/16/24/32-bit or IEEE float32, mono/stereo; selected channel or average. CSV: value-only (enter sample rate before import), uniform time_s/value (comma, semicolon or tab separators; decimal comma accepted with semicolon or tab, as in French spreadsheet exports; a comma-separated file always treats the comma as the column separator), or an exported time_s/input/output file. Time interval tolerance is 0.1%; irregular inputs are rejected rather than silently resampled. Maximum 524,288 samples/channel, 32 MiB/file. WAV export requires an integer sample rate. The demo is synthetic, not a sensor recording.

`npm run validate:workbench`: 34 reference scenarios (including a French decimal-comma CSV written by Python) and 261,256 numerical observations compared against SciPy/NumPy. See [workbench evidence](public/workbench/validation.json) and [validation scope](docs/VALIDATION.md). These do not replace physical calibration or independent scientific review.

## Advanced workbench and learning (v1.3)
- Select any DSP graph node to analyze/export that prefix of the chain; drag to reorder or use accessible arrow buttons.
- Four synthetic generators (sine, two-tone, linear chirp, impulse) with deterministic uniform noise.
- One-sided power-density spectrogram and block-averaged Welch-type PSD; periodic Hann, no detrending, explicit hop, up to 160 blocks. For long records the blocks may be spaced with gaps; the visualization is a sampled representation, not a complete time-frequency record. PSD units are input-unit²/Hz.
- Crest factor, absolute-threshold fraction, sign crossings; these are descriptive features, not a validated defect detector.
- Python/SciPy and MATLAB/Octave function exports use the selected chain's coefficients and zero initial conditions. Python is numerically tested. MATLAB/Octave output is generated but has not been executed in this environment.
- Print-ready report; choose Save as PDF in the browser. Eight bilingual learning problems with local progress at `/academy/`.
- Optional Web Serial capture (115200 baud, one numeric value per line, up to 10,000 samples) with an Arduino Uno example. Explicit user permission is required and support depends on browser/platform. Nominal sample rate; uncalibrated ADC codes; physical timing, jitter and acquisition have not been verified on hardware.

`npm run validate:advanced`: 19 independent scenarios, 78,160 observations, SciPy spectrogram/Welch and executed Python export. [Evidence](public/workbench/advanced-validation.json). Total: 200 numerical scenarios, 434,040 observations across the three validation suites. These are comparisons against numerical references, not independent peer review or instrument calibration.

References: [SciPy Welch](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.welch.html), [SciPy spectrogram](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.spectrogram.html), [Web Serial API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API).
