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
  step. 2 have only L4 (properties): haar, qam256. An L3 check detects coding errors, not modelling errors.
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

- Browsers: automated end-to-end checks run in headless Chromium/Chrome only. Firefox, Safari and real
  mobile devices have not been verified by the automated suite (status will be updated by the main
  release audit). Web Serial is available in Chromium-based browsers only.
- Accessibility: charts have text alternatives and controls are keyboard-focusable, but no audit with a
  screen reader or a WCAG conformance audit has been performed by an independent party.
- Core Web Vitals have not been measured on real users (no analytics by design).

## Project

- Licence: to be decided by the owner; no licence file is published yet.
- Development used AI coding assistants; see the development note in the README.
