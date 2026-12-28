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
