# Signal Lab — Mehdi Abdelhak
A standalone bilingual interactive mathematics and signal processing laboratory. Explore 70 computational models across 11 subject areas, including Fourier analysis, sampling, filtering, modulation, estimation and radar. No account, external runtime API or paid dependency.

## Reproduce the results
```bash
npm test                       # 172 JS regression and parameter tests
npm run build
npm run dev                    # http://127.0.0.1:4173/
python3 -m pip install numpy scipy
npm run validate:science       # independent NumPy/SciPy/analytical benchmarks
```
Node.js 20+; Python and scientific packages are required only for the validation script, not the static website.

**Numerical verification:** 70/70 models, 112/112 scenarios, 50,207 scalar numerical checks. The [scientific evidence](public/signal/validation.json) includes the observed absolute errors, numerical tolerances, and library versions. See [methodology and limitations](docs/VALIDATION.md). These are idealized educational simulations, not physically calibrated or externally peer-reviewed engineering instruments.

## Architecture
- `public/index.html`: standalone landing page and animated signal.
- `public/signal/`: bilingual experiments, MathML, curriculum, validation evidence and responsive UI.
- `public/core/`: calculation and plotting functions.
- `scripts/validate-science.py`: independent numerical benchmarks.
- `tests/`: automated JS regressions.

Static output: `dist/`. Deploy with the included Vercel configuration, on a free plan if eligible. The site has no tracking. The project is AI-assisted; authorship, models and assumptions should be reviewed before professional presentation.

## Real-signal workbench (v1.2)
Open `/workbench/` to load a WAV or CSV measurement and apply a reorderable, bypassable chain of up to 12 stages: low-pass, high-pass, band-pass, notch, moving average, gain, DC removal, peak normalization. A Web Worker computes the results locally. Time views preserve narrow peaks with min/max decimation. FFT block and window are selectable. Export a comparison CSV, mono float32 WAV, or JSON processing metadata. No file leaves the browser.

WAV: PCM 8/16/24/32-bit or IEEE float32, mono/stereo; selected channel or average. CSV: value-only (enter sample rate before import), uniform time_s/value (comma, semicolon, tab; period decimal), or an exported time_s/input/output file. Time interval tolerance is 0.1%; irregular inputs are rejected rather than silently resampled. Maximum 524,288 samples/channel, 32 MiB/file. WAV export requires an integer sample rate. The demo is synthetic, not a sensor recording.

`npm run validate:workbench`: 33 reference scenarios and 256,644 numerical observations compared against SciPy/NumPy. See [workbench evidence](public/workbench/validation.json) and [validation scope](docs/VALIDATION.md). These do not replace physical calibration or independent scientific review.
