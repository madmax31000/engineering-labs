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
