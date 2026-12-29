# Expert review dossier

For teaching researchers and engineers in signal processing, telecommunications and radar who agree to
review part of Signal Lab. It lets a specialist check the experiments of their own field efficiently.

> **Status:** no person or institution has reviewed or validated Signal Lab so far. Any review received will
> be recorded publicly (issue or pull request) with the reviewer's agreement; none will be claimed without it.

## 1. The project in brief

Signal Lab (version 1.0.0-rc.1) is a free, bilingual (French/English) web laboratory: 82 interactive
experiments in 13 chapters, from discovery to advanced level, and a workbench for user-supplied WAV/CSV
signals. Everything runs in the browser. Each displayed result is computed by a pure JavaScript function of
the parameters and verified offline against NumPy/SciPy or closed-form references; the evidence is published
in the repository. Author: Mehdi Abdelhak. Source: https://github.com/madmax31000/engineering-labs.

## 2. Scientific architecture

- An experiment = parameters → pure `run(state)` → metrics and plotted series, plus equations, hypotheses
  and limits, references ([ARCHITECTURE](ARCHITECTURE.md#experiment-module)).
- The same functions are executed by the browser and by `scripts/export-models.mjs`, which feeds the Python
  validators. The validators recompute the observables independently and record, per check, the evidence
  level, the maximum absolute error and the tolerance.
- Evidence levels: **L1** NumPy/SciPy routine computing the quantity from the inputs; **L2** closed form,
  quadrature or theory through a different computational path; **L3** same published algorithm re-coded in
  Python (catches coding errors only); **L4** property or invariant only.
- Conventions: one-sided amplitude spectra (DC and Nyquist not doubled), periodic analysis windows (SciPy
  `get_window`), symmetric windows for FIR design, analytic signal as in `scipy.signal.hilbert`, RBJ biquads,
  Eb/N₀ per information bit.

## 3. Experiments by domain

Equations, hypotheses, references, checks and errors for each experiment are in the
[traceability matrix](TRACEABILITY.md) (anchor = experiment id, e.g. `TRACEABILITY.md#cfar`). The
interactive page is `https://engineering-labs-bay.vercel.app/signal/<id>`.

| Domain | Experiments (ids) |
|---|---|
| Signals and LTI systems | sine, phasor, energy, standard, step, symmetry, exponential, complexmix, convolution, stepresponse, stability, invariance, superposition |
| Fourier, DFT/FFT, time–frequency | fourier, series, window, ctft, stft, epicycles, dft, zeropad, hilbert, haar |
| Laplace and Z transforms | polezero, laplace, ztransform |
| Sampling, quantization, multirate | sampling, quantization, pcm, reconstruct, upsample, decimation, polyphase |
| Filters and filter design | filters, fir, bandpass, notch, butterworth, chebyshev, movingavg, bilinear |
| Random processes, estimation, adaptive filters | correlation, noise, autocorrelation, psd, montecarlo, wiener, kalman, adaptive, rls, lpc |
| Analog modulation | modulation, pm, dsb, ssb, envelope |
| Digital modulation and channel | qam, ofdm, ask, fsk, bpsk, qam256, eye, hamming, ber, raisedcosine, equalization, pll |
| Detection | matched, roc, cfar |
| Radar and arrays | doppler, chirp, fmcw, rangedoppler, beamforming |
| Audio | equalizer, denoise, pitch, compressor, audiofft, goertzel |

## 4. Reproduce the results (5 commands)

```bash
git clone https://github.com/madmax31000/engineering-labs && cd engineering-labs && git switch signal-lab-v2
python3 -m pip install -r requirements.txt          # numpy==2.2.4, scipy==1.15.3
python3 scripts/validate-science.py --check          # 82 experiments, 223 cases
python3 scripts/validate-workbench.py --check && python3 scripts/validate-advanced.py --check
npm test                                             # Node.js ≥ 20, no dependency to install
```

Each validator prints `PASS`/`FAIL` per case and exits non-zero on any failure or untested option value.

## 5. Validation matrix summary

| Suite | Result |
|---|---|
| Experiments | 82/82 models, 223/223 cases, 172,569 observations; checks L1 445, L2 493, L3 119, L4 51 |
| Strongest level per model | L1 49, L2 22, L3 9, L4 2 |
| Workbench | 34/34 scenarios, 261,256 observations |
| Advanced workbench | 19/19 scenarios, 78,160 observations |

Where reviewers are most useful: the 11 experiments whose strongest evidence is L3 or L4 (compressor,
doppler, epicycles, exponential, phasor, quantization, reconstruct, sine, step; haar, qam256), the modelling
assumptions of every experiment (which numerical checks cannot validate), and the pedagogical texts.

## 6. Known limitations

See [LIMITATIONS.md](LIMITATIONS.md): numerical verification only, idealized models, bounded Monte Carlo
precision, no hardware calibration, automated browser checks in Chromium (full suite) and Firefox (page rendering), no external review yet.

## 7. Review grid

Copy one block per experiment reviewed (or use the *Scientific anomaly* issue form).

| Item | Question | Answer (OK / Minor / Major / Critical / N/A) | Comment |
|---|---|---|---|
| Equations | Are the displayed equations correct and consistent with the computation? | | |
| Conventions and units | Are units, normalisations, dB references and sign conventions correct and stated? | | |
| Hypotheses | Are the assumptions and limits stated, and sufficient for the claims made? | | |
| Numerical results | Are the metrics and plots plausible for default and extreme parameters? | | |
| Validation | Is the reference used in the validator independent and the tolerance justified? | | |
| References | Are the cited works appropriate; is a key source missing? | | |
| Pedagogy | Is the level right; is the experiment useful; are the texts clear in French and English? | | |

**Severity scale**

- **Critical** — wrong result or equation that would teach an error.
- **Major** — misleading convention, missing assumption that changes interpretation, non-independent validation.
- **Minor** — imprecise wording, notation, missing reference, cosmetic plot issue.
- **Suggestion** — improvement or extension.

## 8. Reporting an anomaly

1. Open an issue with the **Scientific anomaly** form
   (https://github.com/madmax31000/engineering-labs/issues/new/choose): experiment id, parameters (or the
   page URL), expected vs observed, reference, severity.
2. For a security problem, do not open a public issue: see [SECURITY.md](../SECURITY.md).
3. Each anomaly is answered in the issue; a fix adds a regression test or a validation case, and the
   corresponding entry of the traceability matrix is regenerated. Reviewers are credited only with their
   explicit agreement.
