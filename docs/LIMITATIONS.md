# Known limitations

This list is kept deliberately explicit. Numbers refer to the evidence published at the current commit
(`public/signal/validation.json`).

## Nature of the evidence

- All checks are **numerical comparisons** of the displayed observables with NumPy/SciPy routines, closed
  forms or statistical bounds. There is no experimental validation on hardware, no instrument calibration,
  no certification and **no external peer review so far**: no person or institution has validated the
  project.
- Weakest evidence. Since the counter-audit no experiment has L3 (independent re-implementation of the
  same algorithm) or L4 (property only) as its strongest level: L1 54, L2 28. 28 experiments rest on L2
  (closed form, quadrature or theory by a different path), which can share a modelling assumption with
  the browser code. An L3 check detects coding errors, not modelling errors.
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

- Browsers: the end-to-end suite runs in headless Chromium/Chrome; Firefox 153 ESR was checked by a
  scripted WebDriver BiDi run (all experiment pages hydrated and correct, one interaction, other pages),
  not with the full interactive suite; Safari/WebKit and real mobile or tablet devices are not tested
  (layouts checked in emulation at 390 and 768 px). Web Serial is available in Chromium-based browsers
  only. See `docs/QUALITY.md`.
- Accessibility: axe-core (WCAG 2.2 A/AA rule sets) reports no violation in 344 page analyses (FR and EN,
  desktop and mobile), but no test with a real screen reader and no independent WCAG conformance audit
  has been performed.
- Performance (Lighthouse mobile, simulated, one machine, 3 runs per page; `docs/PERFORMANCE.md`): all 82
  experiment pages meet TBT < 200 ms, LCP ≤ 2.5 s and CLS ≤ 0.1, the highest medians are qam256
  176 ms, raisedcosine 166 ms and ssb 155 ms; 15 of the 82 pages have at least one run above 200 ms. `/signal/rangedoppler` meets the
  target only on 6 runs (one campaign run was disturbed). The workbench (281 ms) and the academy (253 ms)
  miss the TBT target. The eye diagram takes 133 ms per interaction on desktop.
- Pre-rendered pages are French; English is rendered in the browser (`?lang=en`), so English pages do not
  benefit from hydration. Without JavaScript, `/signal/` shows the default experiment and the navigation
  (links to all experiments) instead of the former list with descriptions.
- Core Web Vitals have not been measured on real users (no analytics by design).

## Project

- Licence: to be decided by the owner; no licence file is published yet.
- Development used AI coding assistants; see the development note in the README.
