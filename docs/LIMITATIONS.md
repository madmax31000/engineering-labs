# Known limitations

This list is kept deliberately explicit. Numbers refer to the evidence published at the current commit
(`public/signal/validation.json`).

## Nature of the evidence

- All checks are **numerical comparisons** of the displayed observables with NumPy/SciPy routines, closed
  forms or statistical bounds. There is no experimental validation on hardware, no instrument calibration,
  no certification and **no external peer review so far**: no person or institution has validated the
  project.
- Weakest evidence. 9 experiments have L3 (independent re-implementation of the same algorithm) as their
  strongest level: compressor, doppler, epicycles, exponential, phasor, quantization, reconstruct, sine,
  step. No experiment relies on property checks (L4) alone. An L3 check detects coding errors, not modelling errors.
- The validated states are the defaults, stress cases and every option value of the choice fields;
  continuous parameters are sampled, not exhaustively verified.
- Tolerances are fixed in advance and justified in the validator source; they bound the observed error for
  the tested cases only.

## Models

- Educational, idealized models: fixed sample rates and record lengths in many experiments, ideal
  components, noise-free or AWGN channels unless stated, no hardware non-idealities.
- Monte Carlo experiments (BER, CFAR, ROC, Monte Carlo distribution, LMS/RLS learning curves) have the
  statistical precision of their bounded sample sizes (chosen for interactive speed). For BER, very low
  error rates (below about 1e-4) are estimated from few errors and are imprecise; the theory text says so.
- Specific simplifications stated in the experiments, among others: range–Doppler map ignores
  range–Doppler coupling within a chirp; PLL loop gains come from analog-loop design formulas; DTMF
  decoding uses a simplified 6 dB rule (no twist or duration checks); RLS forgetting factor limited to
  λ ≥ 0.95 (shorter memories become ill-conditioned with coloured input); raised-cosine truncation bounds are
  only claimed for β > 0.05.
- Workbench diagnostics (crest factor, threshold exceedance, zero crossings) are descriptive features, not a
  validated defect detector. Long records are represented in the spectrogram by sampled blocks.
- Workbench serial acquisition: nominal sample rate, uncalibrated ADC codes; timing and jitter have not been
  measured on hardware. The MATLAB/Octave export is generated but has not been executed in CI (the Python
  export is executed and validated).

## Software and platforms

- Browsers: the end-to-end suite runs in headless Chromium/Chrome; Firefox 153 ESR was checked on every
  page (no JavaScript error) but not with the full interactive suite; Safari/WebKit and real mobile devices
  are not tested. Web Serial is available in Chromium-based browsers only. See `docs/QUALITY.md`.
- Accessibility: axe-core (WCAG 2.2 A/AA rule sets) reports no violation on 87 pages, but no test with a
  real screen reader and no independent WCAG conformance audit has been performed.
- Performance: experiment pages parse every model on load (Lighthouse mobile TBT up to ~900 ms measured
  under load); four experiments take 100–140 ms per interaction on desktop.
- Core Web Vitals have not been measured on real users (no analytics by design).

## Project

- Licence: to be decided by the owner; no licence file is published yet.
- Development used AI coding assistants; see the development note in the README.
