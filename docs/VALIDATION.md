# Scientific validation / Validation scientifique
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

Equations are displayed in each bilingual module. Tests do not establish correctness for all inputs. Additional planned checks: quantitative FM sidebands against Bessel functions, Monte Carlo SER confidence intervals and published analytical benchmarks, broader browser compatibility, accessibility audit, independent review.

## v0.3.0
New experiments: sine, phasor, energy/power, Fourier series, spectral windowing, quantization, FIR, cross-correlation, poles/zeros, AWGN, simplified OFDM and monostatic Doppler. Additional unit tests compare selected model properties to analytical results and exercise defaults and parameter endpoints in both languages. These are educational simulations: OFDM is a real cosine demonstration (no complex QAM or cyclic prefix); Doppler uses nonrelativistic monostatic free-space assumptions; the first-order pole-zero example is complex-valued. Independent verification remains recommended.

## v1.0.0
All 70 modules run with defaults, individual parameter extrema and choices in French and English. Models in the new catalogue have explicit assumptions and limitations. The automated test suite proves finite numerical results and selected analytical properties, not exhaustive scientific validation of every model. Analog filter prototypes plot analytical magnitude only; audio lessons use silent synthetic input arrays; radar and array models are idealized.

Automated verification: 172 passing tests, including exhaustive single-error Hamming correction, Haar energy preservation, Butterworth cutoff, beam steering, matched-filter delay and STFT ridge.

## 1.1 — Numerical verification against independent calculation paths
**70/70 experiment models; 112/112 scenarios; 50,207 scalar numerical observations.** Tested in the local environment using NumPy and SciPy (exact versions and tolerances in [validation.json](../public/signal/validation.json)). Each default model has a selected numerical benchmark, with 42 additional challenging cases. For the eye, autocorrelation and matched filter, the main benchmark explicitly removes noise; a separate reproducible test checks the noise generation and SNR. The cases include Nyquist equality, coincident tones, extreme FFT sizes, critical damping, large filter order, zero-dB QAM, maximum FMCW range and steering angles. These are not measurements of physical equipment.

Reproduce: `python3 -m pip install numpy scipy`, then `npm run validate:science`. The Node exporter executes exactly the modules served to the browser. The Python reference computes selected output quantities independently (NumPy FFT, SciPy filter design and response, cross-correlation, STFT, Welch, Hilbert, chirp, numerical quadrature, Bessel function, normal PDF and analytical identities). Selected noise samples are exported **as inputs**, not as expected outputs. No reference is derived by importing the JavaScript algorithm into Python. Reference cases use absolute and relative tolerances, fixed before comparison, included with each measured error. Rounded UI metrics are checked with a tolerance appropriate to their displayed precision.

This is reproducible numerical verification across the entire catalogue, with 172 additional JS regression/smoke tests. It does not establish universal correctness; parameter combinations not included in the benchmark, accessibility across all browsers, pedagogy and independent expert peer review remain open. No external certification is claimed.

Scientific references:
- [MIT OpenCourseWare — Alan Oppenheim, Signals and Systems](https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/)
- [MIT OpenCourseWare — signals and systems reading list](https://www.ocw.mit.edu/courses/6-003-signals-and-systems-fall-2011/pages/readings/)
- [Steven W. Smith, The Scientist and Engineer's Guide to DSP](https://www.dspguide.com/)
- [SciPy signal processing reference](https://docs.scipy.org/doc/scipy/reference/signal.html)
- [SciPy filter frequency responses, freqz](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.freqz.html) and [freqs](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.freqs.html)

## 1.2 — Real-signal workbench
New workbench validation: **33 scenarios, 256,644 numerical observations** against NumPy and SciPy. In addition, the complete JavaScript suite has **205 tests** (33 new). Run `npm run validate:workbench` with NumPy/SciPy installed. [Full per-case results](../public/workbench/validation.json).
- Low/high-pass biquads validated against SciPy Butterworth SOS at Q=1/sqrt(2), and direct filter transfer function for other Q; bandpass/notch compared against SciPy iirpeak/iirnotch at the corresponding bandwidth. Tests include 1 kHz and 48 kHz, low/high center frequencies and several Q values.
- Moving average, gain, DC removal, peak normalization, bypass and ordered composition checked against separate calculations.
- NumPy real FFT and SciPy symmetric Hann reference; one-sided coherent-gain-corrected amplitude, DC/Nyquist not doubled.
- Independent Python-generated PCM WAV, float32 stereo WAV, CSV timestamps; Python reads browser pipeline exported float32 WAV and CSV and compares samples. Additional JS tests cover PCM 8/16/24/32-bit, malformed inputs, transient handling, peak preservation and export/import.
- All reference input data are synthetic calibration signals, not measured physical signals. User-provided measurements retain their original uncertainty. No physical certification or peer review. Filter stability near Nyquist/DC is guarded with a relative cutoff margin of 10^-6 Fs. Causal zero-initialized filters preserve startup transients. The FFT uses an observed power-of-two block, at most 32768 samples; no zero-padding, no full-file PSD.

Reference: [SciPy lfilter](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.lfilter.html), [sosfilt](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.sosfilt.html).

### v1.3 advanced analysis
Run `npm run validate:advanced`. The independent Python harness compares density spectrogram and averaged periodograms (SciPy periodic Hann, no detrending) against implementation arrays at 1 kHz and 48 kHz, with three segment lengths and tone/chirp/noise data. It also executes the exported Python function across the eight stages and compares with the JS processing chain. 19 scenarios; 78,160 scalar values. See `public/workbench/advanced-validation.json`. Long records may have gaps between blocks because display work is bounded. Arduino acquisition uses nominal rate only; serial hardware, ADC calibration, clock accuracy and MATLAB/Octave runtime equivalence require separate verification.
