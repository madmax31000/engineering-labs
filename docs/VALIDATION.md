# Scientific validation / Validation scientifique

> Versioning: the first public release is **v1.0.0**. Earlier labels in this file and in the Git history (v0.3.0, v1.0.0, 1.1, 1.2, 2.0) are internal development stages, kept for traceability.

The executable tests compare numerical output to direct definitions and closed-form reference cases. No external certification or laboratory instrument calibration is claimed.

| Model | Reference case | Limitation |
|---|---|---|
| FFT | direct O(N²) DFT; impulse; isolated tone; DC and Nyquist | power of two, rectangular observation window, leakage |
| Sampling | signed alias reproduces samples; modulo folding | pure sine only; not a general reconstruction |
| IIR | step response 1−α^(n+1); residual reconstruction | zero initial state; nominal analog cutoff not exact digital −3 dB |
| Convolution | [1,2,3] * [1,−1] = [1,1,1,−3] | finite signals zero-padded |
| AM | carrier amplitude 1, each first sideband m/2 | ideal multiplier, no channel |
| FM | β=0 reduces to carrier | numerical FFT, no receiver |
| QAM | mean energy 1, unique points; repeatability; strong SNR lowers SER | discrete empirical symbol error rate, not BER; AWGN only |

Equations are displayed in each bilingual module. Tests do not establish correctness for all inputs. (Historical v0 note: FM Bessel sidebands and a QAM SER statistical check have since been added — see v2 below.)

## Internal development stage A (labelled v0.3.0 in history)
New experiments: sine, phasor, energy/power, Fourier series, spectral windowing, quantization, FIR, cross-correlation, poles/zeros, AWGN, simplified OFDM and monostatic Doppler. Additional unit tests compare selected model properties to analytical results and exercise defaults and parameter endpoints in both languages. These are educational simulations: OFDM is a real cosine demonstration (no complex QAM or cyclic prefix); Doppler uses nonrelativistic monostatic free-space assumptions; the first-order pole-zero example is complex-valued. Independent verification remains recommended.

## Internal development stage B (labelled v1.0.0 in history)
All 70 modules run with defaults, individual parameter extrema and choices in French and English. Models in the new catalogue have explicit assumptions and limitations. The automated test suite proves finite numerical results and selected analytical properties, not exhaustive scientific validation of every model. Analog filter prototypes plot analytical magnitude only; audio lessons use silent synthetic input arrays; radar and array models are idealized.

Automated verification: 172 passing tests, including exhaustive single-error Hamming correction, Haar energy preservation, Butterworth cutoff, beam steering, matched-filter delay and STFT ridge.

## Internal stage C (labelled 1.1) — Numerical verification against independent calculation paths
**70/70 experiment models; 112/112 scenarios; 50,207 scalar numerical observations.** Tested in the local environment using NumPy and SciPy (exact versions and tolerances in [validation.json](../public/signal/validation.json)). Each default model has a selected numerical benchmark, with 42 additional challenging cases. For the eye, autocorrelation and matched filter, the main benchmark explicitly removes noise; a separate reproducible test checks the noise generation and SNR. The cases include Nyquist equality, coincident tones, extreme FFT sizes, critical damping, large filter order, zero-dB QAM, maximum FMCW range and steering angles. These are not measurements of physical equipment.

Reproduce: `python3 -m pip install numpy scipy`, then `npm run validate:science`. The Node exporter executes exactly the modules served to the browser. The Python reference computes selected output quantities independently (NumPy FFT, SciPy filter design and response, cross-correlation, STFT, Welch, Hilbert, chirp, numerical quadrature, Bessel function, normal PDF and analytical identities). Selected noise samples are exported **as inputs**, not as expected outputs. No reference is derived by importing the JavaScript algorithm into Python. Reference cases use absolute and relative tolerances, fixed before comparison, included with each measured error. Rounded UI metrics are checked with a tolerance appropriate to their displayed precision.

This is reproducible numerical verification across the entire catalogue, with 172 additional JS regression/smoke tests. It does not establish universal correctness; parameter combinations not included in the benchmark, accessibility across all browsers, pedagogy and independent expert peer review remain open. No external certification is claimed.

Scientific references:
- [MIT OpenCourseWare — Alan Oppenheim, Signals and Systems](https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/)
- [MIT OpenCourseWare — signals and systems reading list](https://www.ocw.mit.edu/courses/6-003-signals-and-systems-fall-2011/pages/readings/)
- [Steven W. Smith, The Scientist and Engineer's Guide to DSP](https://www.dspguide.com/)
- [SciPy signal processing reference](https://docs.scipy.org/doc/scipy/reference/signal.html)
- [SciPy filter frequency responses, freqz](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.freqz.html) and [freqs](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.freqs.html)

## Internal stage D (labelled 1.2) — Real-signal workbench
New workbench validation: **33 scenarios, 256,644 numerical observations** against NumPy and SciPy. In addition, the complete JavaScript suite has **205 tests** (33 new). Run `npm run validate:workbench` with NumPy/SciPy installed. [Full per-case results](../public/workbench/validation.json).
- Low/high-pass biquads validated against SciPy Butterworth SOS at Q=1/sqrt(2), and direct filter transfer function for other Q; bandpass/notch compared against SciPy iirpeak/iirnotch at the corresponding bandwidth. Tests include 1 kHz and 48 kHz, low/high center frequencies and several Q values.
- Moving average, gain, DC removal, peak normalization, bypass and ordered composition checked against separate calculations.
- NumPy real FFT and SciPy periodic Hann reference (v2; symmetric before); one-sided coherent-gain-corrected amplitude, DC/Nyquist not doubled.
- Independent Python-generated PCM WAV, float32 stereo WAV, CSV timestamps; Python reads browser pipeline exported float32 WAV and CSV and compares samples. Additional JS tests cover PCM 8/16/24/32-bit, malformed inputs, transient handling, peak preservation and export/import.
- All reference input data are synthetic calibration signals, not measured physical signals. User-provided measurements retain their original uncertainty. No physical certification or peer review. Filter stability near Nyquist/DC is guarded with a relative cutoff margin of 10^-6 Fs. Causal zero-initialized filters preserve startup transients. The FFT uses an observed power-of-two block, at most 32768 samples; no zero-padding, no full-file PSD.

Reference: [SciPy lfilter](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.lfilter.html), [sosfilt](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.sosfilt.html).

### v1.3 advanced analysis
Run `npm run validate:advanced`. The independent Python harness compares density spectrogram and averaged periodograms (SciPy periodic Hann, no detrending) against implementation arrays at 1 kHz and 48 kHz, with three segment lengths and tone/chirp/noise data. It also executes the exported Python function across the eight stages and compares with the JS processing chain. 19 scenarios; 78,160 scalar values. See `public/workbench/advanced-validation.json`. Long records may have gaps between blocks because display work is bounded. Arduino acquisition uses nominal rate only; serial hardware, ADC calibration, clock accuracy and MATLAB/Octave runtime equivalence require separate verification.

## 1.0.0-rc.1 — Evidence levels, computed models, full option coverage
Run `npm run validate:science` (writes the evidence) or `python3 scripts/validate-science.py --check` (verifies only; used in CI).

**70/70 models; 147/147 scenarios; 94,624 scalar observations; every UI option value validated** (the script fails if a new option is added without a validated case).

Every comparison is tagged with an evidence level, recorded per check in [validation.json](../public/signal/validation.json):

| Level | Meaning | Models whose strongest check is at this level |
|---|---|---|
| L1 external library | NumPy/SciPy/PyWavelets routine computing the quantity from the inputs | 52 |
| L2 analytic, independent | closed form, quadrature or theory reached by a different computational path | 25 |
| L3 re-implementation | the same published algorithm re-coded in Python: detects coding errors, **not** modelling errors | 5: compressor, epicycles, quantization, reconstruct, step (sine, exponential, phasor and doppler gained ODE / matrix-exponential / exact-geometry checks in rc.1) |
| L4 property only | invariants (perfect reconstruction, energy, uniqueness) | 0 (haar and qam256 were raised to L1 in rc.1) |

Changes from the internal development stages:
- **Models that displayed a predetermined result now compute it.** Hilbert transform (FFT analytic signal, measured phase shift), SSB (phasing method with a computed Hilbert transform, LSB/USB, measured opposite-sideband level), AM envelope detection (ideal diode–RC peak detector with adjustable τ, or Hilbert envelope, RMS error to the message), three-band equalizer (cascade of RBJ cookbook biquads applied to the signal, measured tone gains), pole–zero (computed stability; conjugate-pair real filter or single complex pair shown on −fs/2…fs/2), LMS (computed verdict, bounds 2/max x² and 2/E[x²], step range extended so divergence is observable).
- **Circular checks replaced.** Inputs are regenerated in Python rather than read back from plotted data where possible; superposition, time invariance, Kalman (steady-state Riccati gain), Wiener (target noise power, MSE property), QAM (SER within 4σ of square-M-QAM theory), ASK/FSK/BPSK (coherent demodulation recovers the bits), CTFT and Fourier-series coefficients (quadrature), energy (integral), pitch (NumPy argmax) gained independent references.
- **Spectral windows**: analysis windows are now periodic (SciPy `get_window` convention) everywhere — experiments, STFT, Welch and the workbench FFT; FIR design keeps the symmetric window required for linear phase.
- **Mutation check of the validator**: six deliberate faults (Hilbert sign, SSB sideband sign, equalizer Q, Kalman gain, symmetric window, RC detector rectification) were each injected in a scratch copy; every one made the validation fail.

Still not claimed: experimental validation on hardware, external peer review, certification. L3/L4 models remain the weakest evidence and are listed above.

### 1.0.0-rc.1 — Workbench, interchange and CI

- Workbench suite: **34 scenarios, 261,256 numerical observations** (one new: a French spreadsheet CSV — `;` columns, decimal comma, accented header — written by Python and parsed by the JavaScript importer). Advanced suite unchanged: 19 scenarios, 78,160 observations. Total across the three suites: **200 scenarios, 434,040 observations**.
- GitHub Actions runs the three suites with pinned `numpy==2.2.4` and `scipy==1.15.3` (`requirements.txt`) in `--check` mode: any mismatch, or any model option without a validation case, fails the build. An injected window fault in each engine was confirmed to fail its job.
- Scope is unchanged: these are comparisons against independent numerical and analytical references, not peer review or physical instrument calibration.

### 1.0.0-rc.1 — Current state (82 experiments)

| Suite | Result |
|---|---|
| Experiments (`validate-science.py`) | 82/82 models, 229/229 cases, 180,270 numerical observations, every UI option value covered |
| Workbench (`validate-workbench.py`) | 34/34 scenarios, 261,256 observations |
| Advanced workbench (`validate-advanced.py`) | 19/19 scenarios, 78,160 observations |
| Total | 282 scenarios, 519,686 observations (NumPy 2.2.4, SciPy 1.15.3, PyWavelets 1.8.0) |

Checks by level: L1 465, L2 520, L3 122, L4 53. Strongest level per model: L1 54, L2 28, L3 0, L4 0.
The last five experiments that rested on L3 (compressor, epicycles, quantization, reconstruct, step)
gained independent paths after the counter-audit: compressor (midpoint integral of the slope
definition, L2), epicycles (`N·ifft` of the two-coefficient spectrum, L1), quantization (exhaustive
nearest-level search, L2), reconstruct (inverse DTFT by `quad_vec`, L2), step (`unit_impulse`, `lfilter`
accumulator, L1). Their L3 checks remain as additional evidence. Per-experiment checks, errors and
tolerances: [TRACEABILITY.md](TRACEABILITY.md).

**Counter-audit of fb5bd5f (December 2026).** An external counter-audit showed three defects, each
reproduced before correction: a complex comparison discarded the imaginary part (a 256-QAM grid shifted by
1e-4 still passed), truncated result lists passed (33/34 workbench, 18/19 advanced scenarios, exit 0), and
the mutation runner counted every fault as detected when the Python interpreter could not start. Fixes:
complex comparisons, refusal of empty comparisons and shape mismatches, `zip(strict=True)`, a case that
executes no check fails, the expected scenario count is enforced, validators run with `python -W error`.
Permanent guards: 8 unit tests of the comparison helpers (`scripts/tests/`; 4 of them fail on the
pre-patch helpers) and the mutation suite below.

**Counter-audit of fd3090d (29 December 2026).** A second external counter-audit found no error in the
delivered calculations but two faults the validators accepted, both reproduced on scratch copies before
correction:

1. *Incomplete inventory.* With `eye` removed from the export, `validate-science.py` passed with 81/81
   models and 225/225 cases. The validator now holds the reviewed list of the 82 models and their case
   counts (`CASE_COUNTS`) and fails on any missing or unexpected entry; update it whenever a model or
   stress case is added or retired.
2. *Ignored FFT size.* With the size forced to 256 in `timeFrequency`, the 19 advanced scenarios and the
   28 tests of `advanced.test.js` passed, because SciPy was given the size returned by the code under test.
   The reference now uses the requested size, and hop, bins and frame count are checked.

The same review noted that eye, autocorrelation and matched were only validated with their noise set to
zero: scaling that noise by 1.01 left 226/226 cases passing. Their default states are now validated with
the noise on. The seeded noise is regenerated in Python (a replica of the generator, hence L3 for the noise
itself) and the outputs are recomputed with SciPy (L1), absolute tolerance 1e-12. Maximum absolute errors:
4.4e-16 (eye), 7.8e-16 (autocorrelation), 1.8e-15 (matched, true lag of 25 samples recovered). The
noise-free states are kept as extra cases (226 → 229).

**Mutation suite** (`node scripts/mutation.mjs`, in CI). The three validators must first pass on the
unmodified code (otherwise exit 2, nothing counted); then 22 faults are injected one at a time into a
scratch copy, and each must make its validator fail with its expected signature: 7 model faults (analytic
signal gain, RBJ peaking α, analysis window, Kalman gain, Goertzel coefficient, Q function, workbench
window), the 3 defects of the first counter-audit, the 2 of the second, 3 faults in the default noise (eye,
autocorrelation, matched), 2 vacuous passes (a case that executes no check, an empty Monte
Carlo BER series) and 5 faults in the former L3 models. Result at the current commit: 22/22 detected
(17/17 at fd3090d, before the second counter-audit). The first
three counter-audit mutations are missed by the pre-patch code (checked once, not in CI).

**Twelve experiments added for 1.0.0** (`public/signal/research/`, validators in `scripts/science/`). Each
was mutation-checked: one injected fault per model made the validator exit with code 1.

| Experiment | Level | Cases | Evidence levels used | Independent reference | References |
|---|---|---|---|---|---|
| ber — BER vs Eb/N₀ (BPSK, QPSK, 16-QAM) | Engineer | 4 | L2, L4 | theory integrated over decision regions; simulated points within a binomial confidence band | Proakis & Salehi 2008; Haykin 2009 |
| raisedcosine — RC / RRC pulses | Engineer | 5 | L1, L2 | NumPy FFT and convolution; pulse recomputed from its spectrum by quadrature | Proakis & Salehi 2008; Haykin 2009 |
| equalization — ZF / MMSE / LMS | Engineer | 6 | L1–L4 | `scipy.linalg.solve_toeplitz`; theoretical MSE of the displayed filter | Proakis & Salehi 2008; Haykin 2014 |
| pll — second-order PLL | Advanced | 5 | L1–L3 | `scipy.signal.lfilter` of the loop error transfer function; zero steady-state error; noise bandwidth | Proakis & Salehi 2008; Haykin 2009 |
| rangedoppler — FMCW range–Doppler map | Advanced | 4 | L1, L2 | `numpy.fft.fft2` on the same signal; estimates within half a bin of the truth | Richards 2014 |
| cfar — cell-averaging CFAR | Engineer | 5 | L2, L3 | false-alarm and detection probabilities by numerical integration | Richards 2014; Kay 1998 |
| rls — RLS vs LMS | Advanced | 6 | L1–L3 | `numpy.linalg.solve` of the weighted regularised least-squares problem at every step | Haykin 2014; Widrow & Hoff 1960 |
| bilinear — Butterworth by bilinear transform | Engineer | 7 | L1, L2 | `scipy.signal.butter`, `bilinear_zpk`, `freqz_zpk`; closed-form warping | Oppenheim & Schafer 2010; Lyons 2010 |
| polyphase — rational resampling | Intermediate | 7 | L1–L4 | `scipy.signal.firwin`, `upfirdn`, `freqz` | Vaidyanathan 1993; Oppenheim & Schafer 2010 |
| lpc — Levinson–Durbin linear prediction | Engineer | 6 | L1, L2 | `scipy.linalg.solve_toeplitz`, `numpy.correlate`, `freqz`, `np.roots` | Kay 1993; Oppenheim & Schafer 2010; Proakis & Salehi 2008 |
| goertzel — DTMF detection | Intermediate | 15 | L1, L2 | NumPy FFT \|X[k]\|² and the decision recomputed from it | Goertzel 1958; Lyons 2010; Proakis & Salehi 2008 |
| roc — known-signal detection, ROC | Engineer | 6 | L1, L2, L4 | `scipy.stats.norm`, Mann–Whitney AUC, statistical bounds on P_D | Kay 1998; Proakis & Salehi 2008 |

Full citations: [REFERENCES.md](REFERENCES.md).

### Validation protocol

Applied to every experiment; deviations are listed in [LIMITATIONS.md](LIMITATIONS.md).

1. Identify the equations and hypotheses (displayed in the experiment and in `theory`).
2. Check units and conventions (one-sided spectra, periodic analysis windows, dB references, sign of the
   Hilbert transform, Eb/N₀ definition…).
3. Check the numerical implementation (unit and behavioural tests in `tests/`).
4. Compare with an independent reference (L1/L2 preferred; L3/L4 labelled as such).
5. Test several configurations: defaults, stress cases, every option value.
6. Test limit cases (extreme parameters, zero noise, boundary frequencies).
7. Measure the numerical error (maximum absolute error recorded per check).
8. Fix justified tolerances before comparison (comment in the validator).
9. Document limits (`theory` text, this file, LIMITATIONS.md).
10. Associate published references (`bibliography.js`, REFERENCES.md).

Not claimed: experimental validation, instrument calibration, certification, external peer review, or
correctness for parameter values that were not tested.
