import * as d from '../core/dsp.js';
import * as m from './models.js';
import { xy } from '../core/plot.js';
const C = '#77f1cf',
  B = '#a7b9ff',
  A = '#f9b37a';
const line = (data, color = C, mode = 'line', extra = {}) => ({ data, color, mode, ...extra });
const r = (key, fr, en, min, max, step, value, unit = '') => ({
  key,
  fr,
  en,
  min,
  max,
  step,
  value,
  unit
});
const ch = (key, fr, en, options, value) => ({ key, fr, en, options, value });
const module = (id, chapter, icon, name, desc, fields, theory, run, math) => ({
  id,
  chapter,
  icon,
  name,
  desc,
  fields,
  theory,
  run,
  ...(math ? { math } : {})
});
export function extraModules(tr) {
  const chart = (title, legend, series, opts) => ({ title, legend, series, opts });
  return [
    module(
      'sine',
      'basics',
      '∿',
      ['Sinusoïde', 'Sinusoidal signal'],
      [
        'Modifiez amplitude, fréquence et phase et observez le signal et sa période.',
        'Change amplitude, frequency and phase and observe signal and period.'
      ],
      [
        r('a', 'Amplitude', 'Amplitude', 0.1, 3, 0.1, 1, 'V'),
        r('f', 'Fréquence', 'Frequency', 1, 20, 1, 5, 'Hz'),
        r('phase', 'Phase', 'Phase', -180, 180, 5, 0, '°')
      ],
      [
        'Une phase positive avance le signal. La période vaut l’inverse de la fréquence. Ici la tension est idéale, sans bruit.',
        'Positive phase advances the signal. Period is inverse frequency. This is an ideal noiseless voltage.'
      ],
      s => {
        const x = d.samples(t => s.a * d.sine(s.f, t, (s.phase * Math.PI) / 180), 1000, 501);
        return {
          metrics: [
            ['T', (1000 / s.f).toFixed(1) + ' ms'],
            ['V RMS', (s.a / Math.sqrt(2)).toFixed(3) + ' V'],
            ['φ', s.phase + '°']
          ],
          plots: [
            chart(tr('Signal temporel', 'Time domain'), 'x(t)', [line(xy(x, 1000))], {
              ylim: [-3.2, 3.2],
              ylabel: 'V'
            })
          ]
        };
      }
    ),
    module(
      'phasor',
      'basics',
      '⟳',
      ['Phaseur complexe', 'Complex phasor'],
      [
        'Reliez la rotation dans le plan complexe à la projection sinusoïdale.',
        'Relate a rotating complex vector to its sinusoidal projection.'
      ],
      [
        r('a', 'Amplitude', 'Amplitude', 0.2, 2, 0.1, 1),
        r('phase', 'Angle', 'Angle', 0, 360, 1, 50, '°')
      ],
      [
        'Le phaseur est représenté à un instant donné. Sa partie réelle est A cos φ, sa partie imaginaire A sin φ.',
        'The phasor is shown at one instant. Its real part is A cos φ and imaginary part A sin φ.'
      ],
      s => {
        const q = (s.phase * Math.PI) / 180,
          p = { x: s.a * Math.cos(q), y: s.a * Math.sin(q) },
          circle = Array.from({ length: 181 }, (_, i) => ({
            x: s.a * Math.cos((d.TAU * i) / 180),
            y: s.a * Math.sin((d.TAU * i) / 180)
          }));
        return {
          metrics: [
            ['Re', p.x.toFixed(3)],
            ['Im', p.y.toFixed(3)],
            ['|z|', s.a.toFixed(2)]
          ],
          plots: [
            chart(
              tr('Plan complexe', 'Complex plane'),
              'Re / Im',
              [line(circle, B), line([{ x: 0, y: 0 }, p], C), line([p], A, 'dots', { radius: 7 })],
              { xlim: [-2.2, 2.2], ylim: [-2.2, 2.2], xlabel: 'Re', ylabel: 'Im', equal: true }
            )
          ]
        };
      }
    ),
    module(
      'energy',
      'basics',
      '⌁',
      ['Énergie et puissance', 'Energy & power'],
      [
        'Observez l’énergie cumulée et la puissance moyenne d’un signal de durée finie.',
        'Observe accumulated energy and mean power of a finite signal.'
      ],
      [
        r('a', 'Amplitude', 'Amplitude', 0.1, 3, 0.1, 1),
        r('length', 'Durée', 'Duration', 0.1, 2, 0.1, 1, 's')
      ],
      [
        'L’énergie discrète est la somme des carrés. Pour approximer l’intégrale temporelle, divisez par la fréquence d’échantillonnage. La puissance affichée est la moyenne des carrés.',
        'Discrete energy is the sum of squares. Divide by the sampling rate to approximate temporal energy. Power shown is mean square.'
      ],
      s => {
        const fs = 1000,
          x = d.samples(t => s.a * d.sine(5, t), fs, Math.round(fs * s.length));
        let cum = 0;
        const e = x.map(v => (cum += (v * v) / fs));
        return {
          metrics: [
            ['E', e.at(-1).toFixed(3)],
            ['P', m.power(x).toFixed(3)],
            ['RMS', Math.sqrt(m.power(x)).toFixed(3)]
          ],
          plots: [
            chart(tr('Énergie cumulée', 'Accumulated energy'), 'E(t)', [line(xy(e, fs), A)], {
              ylabel: 'E'
            }),
            chart(tr('Signal', 'Signal'), 'x(t)', [line(xy(x, fs))], {
              ylim: [-3.2, 3.2],
              ylabel: 'A'
            })
          ]
        };
      }
    ),
    module(
      'series',
      'frequency',
      '≋',
      ['Série de Fourier', 'Fourier series'],
      [
        'Reconstruisez un créneau par addition de ses harmoniques impaires.',
        'Reconstruct a square wave by adding odd harmonics.'
      ],
      [
        r('n', 'Harmoniques', 'Harmonics', 1, 25, 1, 5),
        r('f', 'Fondamentale', 'Fundamental', 1, 5, 1, 2, 'Hz')
      ],
      [
        'L’approximation tronquée présente le phénomène de Gibbs près des discontinuités. Augmenter le nombre d’harmoniques resserre la zone d’oscillation sans supprimer entièrement le dépassement.',
        'The truncated approximation exhibits Gibbs ringing near discontinuities. More harmonics narrow the ringing region without eliminating the overshoot.'
      ],
      s => {
        const fs = 2000,
          t = d.samples(t => Math.sign(d.sine(s.f, t)), fs, 1001),
          y = d.samples(t => m.squareSeries(t, s.f, s.n), fs, 1001),
          h = Array.from({ length: s.n }, (_, i) => ({
            x: (2 * i + 1) * s.f,
            y: 4 / (Math.PI * (2 * i + 1))
          }));
        return {
          metrics: [
            ['N', s.n],
            [tr('Dernière harmonique', 'Highest harmonic'), (2 * s.n - 1) * s.f + ' Hz']
          ],
          plots: [
            chart(
              tr('Reconstruction', 'Reconstruction'),
              tr('Créneau / somme', 'Square / sum'),
              [line(xy(t, fs), B, 'line', { alpha: 0.5 }), line(xy(y, fs), C)],
              { ylim: [-1.6, 1.6], ylabel: 'A' }
            ),
            chart(tr('Harmoniques impaires', 'Odd harmonics'), 'aₖ', [line(h, A, 'stems')], {
              xlim: [0, 250],
              ylim: [0, 1.4],
              xlabel: 'f (Hz)',
              ylabel: 'A'
            })
          ]
        };
      }
    ),
    module(
      'window',
      'frequency',
      '⌗',
      ['Fenêtrage spectral', 'Spectral windowing'],
      [
        'Comparez les fenêtres rectangulaire, Hann et Hamming pour une fréquence hors bin.',
        'Compare rectangular, Hann and Hamming windows for an off-bin tone.'
      ],
      [
        r('f', 'Fréquence', 'Frequency', 15, 60, 0.25, 33.5, 'Hz'),
        ch(
          'type',
          'Fenêtre',
          'Window',
          [
            ['rect', 'Rectangulaire', 'Rectangular'],
            ['hann', 'Hann', 'Hann'],
            ['hamming', 'Hamming', 'Hamming']
          ],
          'hann'
        )
      ],
      [
        'Le fenêtrage réduit les lobes secondaires au prix d’un lobe principal plus large. Le spectre est corrigé du gain cohérent. Il ne garantit pas une amplitude exacte hors bin.',
        'Windowing reduces sidelobes at the cost of a wider main lobe. The spectrum is corrected for coherent gain; off-bin amplitude remains imperfect.'
      ],
      s => {
        const fs = 256,
          x = d.samples(t => d.sine(s.f, t), fs, 256),
          w = m.windowWeights(256, s.type, true),
          sp = m.windowSpectrum(x, fs, s.type);
        return {
          metrics: [
            ['Δf', '1 Hz'],
            [tr('Gain cohérent', 'Coherent gain'), m.mean(w).toFixed(3)]
          ],
          plots: [
            chart(
              tr('Fenêtre et signal fenêtré', 'Window and windowed signal'),
              'w[n]',
              [
                line(xy(w, fs), A),
                line(
                  xy(
                    x.map((v, i) => v * w[i]),
                    fs
                  )
                )
              ],
              { ylim: [-1.1, 1.1], ylabel: 'A' }
            ),
            chart(
              tr('Spectre en dB', 'Spectrum in dB'),
              '20 log₁₀ |X|',
              [
                line(
                  sp.map(p => ({ x: p.x, y: 20 * Math.log10(Math.max(1e-6, p.y)) })),
                  B
                )
              ],
              { xlim: [0, 100], ylim: [-100, 3], xlabel: 'f (Hz)', ylabel: 'dB' }
            )
          ]
        };
      }
    ),
    module(
      'quantization',
      'digital',
      '▦',
      ['Quantification', 'Quantization'],
      [
        'Comparez le signal continu en amplitude et ses niveaux de quantification.',
        'Compare the continuous-amplitude signal with quantized levels.'
      ],
      [
        r('bits', 'Résolution', 'Resolution', 2, 12, 1, 4, 'bits'),
        r('a', 'Amplitude', 'Amplitude', 0.1, 1, 0.05, 0.85)
      ],
      [
        'Quantificateur uniforme à niveaux incluant les deux extrémités −1 et +1. Le SNR affiché est mesuré sur le signal choisi, pas la formule asymptotique d’un ADC idéal.',
        'Uniform quantizer with levels including both endpoints −1 and +1. SNR is measured on the chosen signal, not the asymptotic ideal ADC formula.'
      ],
      s => {
        const fs = 256,
          x = d.samples(t => s.a * d.sine(5, t), fs, 256),
          y = x.map(v => m.quantize(v, s.bits)),
          e = x.map((v, i) => y[i] - v),
          snr = 10 * Math.log10(m.power(x) / Math.max(1e-15, m.power(e)));
        return {
          metrics: [
            ['L', 2 ** s.bits],
            ['Δ', (2 / (2 ** s.bits - 1)).toFixed(4)],
            ['SNR', snr.toFixed(2) + ' dB']
          ],
          plots: [
            chart(
              tr('Signal quantifié', 'Quantized signal'),
              'x / Q(x)',
              [line(xy(x, fs), B), line(xy(y, fs), C, 'stems')],
              { ylim: [-1.1, 1.1], ylabel: 'A' }
            ),
            chart(
              tr('Erreur de quantification', 'Quantization error'),
              'e[n]',
              [line(xy(e, fs), A)],
              { ylim: [-0.35, 0.35], ylabel: 'A' }
            )
          ]
        };
      }
    ),
    module(
      'fir',
      'filters',
      '≋',
      ['Filtre FIR', 'FIR filter'],
      [
        'Concevez un passe-bas à réponse impulsionnelle finie fenêtrée par Hamming.',
        'Design a Hamming-windowed finite impulse response low-pass filter.'
      ],
      [
        r('n', 'Nombre de coefficients', 'Number of taps', 5, 63, 2, 21),
        r('fc', 'Coupure nominale', 'Nominal cutoff', 10, 180, 5, 70, 'Hz')
      ],
      [
        'FIR symétrique, gain DC normalisé à 1. Le retard de groupe est (N−1)/2 échantillons. La réponse fréquentielle est calculée directement à partir des coefficients.',
        'Symmetric FIR normalized to unity DC gain. Group delay is (N−1)/2 samples. Frequency response is computed directly from the coefficients.'
      ],
      s => {
        const fs = 512,
          h = m.firLowpass(s.n, s.fc, fs),
          sp = m.response(h, fs);
        return {
          metrics: [
            ['N', s.n],
            [tr('Retard', 'Delay'), ((1000 * (s.n - 1)) / 2 / fs).toFixed(2) + ' ms'],
            ['H(0)', h.reduce((a, b) => a + b, 0).toFixed(3)]
          ],
          plots: [
            chart(
              tr('Réponse impulsionnelle', 'Impulse response'),
              'h[n]',
              [line(xy(h), C, 'stems')],
              { xlabel: 'n', ylabel: 'A' }
            ),
            chart(tr('Réponse fréquentielle', 'Frequency response'), '|H(f)|', [line(sp, A)], {
              xlim: [0, fs / 2],
              ylim: [0, 1.2],
              xlabel: 'f (Hz)',
              ylabel: 'A'
            })
          ]
        };
      }
    ),
    module(
      'correlation',
      'noise',
      '⊛',
      ['Intercorrélation', 'Cross-correlation'],
      [
        'Retrouvez un décalage temporel en recherchant le maximum de la corrélation.',
        'Recover a time delay by locating the correlation maximum.'
      ],
      [
        r('delay', 'Retard', 'Delay', 0, 30, 1, 12, tr('éch.', 'samples')),
        r('width', 'Largeur', 'Width', 2, 10, 1, 4, tr('éch.', 'samples'))
      ],
      [
        'Corrélation linéaire non normalisée, signaux prolongés par zéro. Le maximum est positif lorsque le premier signal est retardé par rapport au second.',
        'Unnormalized linear correlation with zero extension. The peak lag is positive when the first signal is delayed relative to the second.'
      ],
      s => {
        const x = Array.from({ length: 64 }, (_, i) =>
            Math.exp(-(((i - 12 - s.delay) / s.width) ** 2))
          ),
          y = Array.from({ length: 64 }, (_, i) => Math.exp(-(((i - 12) / s.width) ** 2))),
          z = m.correlate(x, y),
          peak = z.reduce((a, b) => (b.y > a.y ? b : a));
        return {
          metrics: [
            ['τ', s.delay],
            [tr('Retard estimé', 'Estimated delay'), peak.x],
            [tr('R max', 'max R'), peak.y.toFixed(2)]
          ],
          plots: [
            chart(
              tr('Signaux décalés', 'Delayed signals'),
              'x / y',
              [line(xy(x)), line(xy(y), B)],
              { xlabel: 'n', ylabel: 'A' }
            ),
            chart(
              tr('Intercorrélation', 'Cross-correlation'),
              'Rₓᵧ[k]',
              [line(z, A), line([peak], C, 'dots', { radius: 6 })],
              { xlabel: 'k', ylabel: 'R' }
            )
          ]
        };
      }
    ),
    module(
      'polezero',
      'transforms',
      '⊙',
      ['Pôles et zéros', 'Poles & zeros'],
      [
        'Déplacez un pôle et un zéro pour observer leur effet sur la réponse fréquentielle.',
        'Move a pole and zero to observe their effect on frequency response.'
      ],
      [
        r('rp', 'Rayon du pôle', 'Pole radius', 0, 0.95, 0.05, 0.8),
        r('rz', 'Rayon du zéro', 'Zero radius', 0, 1, 0.05, 0.4),
        r('angle', 'Angle commun', 'Common angle', 0, 180, 5, 60, '°'),
        ch(
          'pair',
          'Configuration',
          'Configuration',
          [
            ['conjugate', 'Paires conjuguées (filtre réel)', 'Conjugate pairs (real filter)'],
            ['complex', 'Pôle et zéro complexes uniques', 'Single complex pole and zero']
          ],
          'conjugate'
        )
      ],
      [
        'Paires conjuguées : H(z)=(1−z₀z⁻¹)(1−z̄₀z⁻¹)/((1−p₀z⁻¹)(1−p̄₀z⁻¹)), coefficients réels, réponse symétrique, affichée de 0 à fₛ/2. Cas complexe : H(z)=(1−z₀z⁻¹)/(1−p₀z⁻¹), coefficients complexes, réponse non symétrique, affichée de −fₛ/2 à fₛ/2. La stabilité causale est évaluée par |p₀| < 1. fₛ = 1000 Hz.',
        'Conjugate pairs: H(z)=(1−z₀z⁻¹)(1−z̄₀z⁻¹)/((1−p₀z⁻¹)(1−p̄₀z⁻¹)), real coefficients, symmetric response shown from 0 to fₛ/2. Complex case: H(z)=(1−z₀z⁻¹)/(1−p₀z⁻¹), complex coefficients, asymmetric response shown from −fₛ/2 to fₛ/2. Causal stability is evaluated as |p₀| < 1. fₛ = 1000 Hz.'
      ],
      s => {
        const theta = (s.angle * Math.PI) / 180,
          conj = s.pair === 'conjugate',
          circ = Array.from({ length: 181 }, (_, i) => ({
            x: Math.cos((d.TAU * i) / 180),
            y: Math.sin((d.TAU * i) / 180)
          })),
          pt = r => ({ x: r * Math.cos(theta), y: r * Math.sin(theta) }),
          mirror = r => ({ x: r * Math.cos(theta), y: -r * Math.sin(theta) }),
          resp = conj
            ? m.dtftConjugatePair(s.rp, s.rz, theta, 1000)
            : m.dtftPoleZero(s.rp, s.rz, theta, 1000, 360, true),
          stable = s.rp < 1;
        return {
          metrics: [
            ['|p₀|', s.rp],
            ['|z₀|', s.rz],
            [
              tr('Stabilité causale', 'Causal stability'),
              stable ? tr('Stable', 'Stable') : tr('Instable', 'Unstable')
            ]
          ],
          plots: [
            chart(
              tr('Plan Z', 'Z plane'),
              tr('Orange : pôle · Vert : zéro', 'Orange: pole · Green: zero'),
              [
                line(circ, B),
                line(conj ? [pt(s.rp), mirror(s.rp)] : [pt(s.rp)], A, 'dots', { radius: 6 }),
                line(conj ? [pt(s.rz), mirror(s.rz)] : [pt(s.rz)], C, 'dots', { radius: 5 })
              ],
              { xlim: [-1.2, 1.2], ylim: [-1.2, 1.2], xlabel: 'Re', ylabel: 'Im', equal: true }
            ),
            chart(tr('Réponse fréquentielle', 'Frequency response'), '|H(eʲω)|', [line(resp, C)], {
              xlabel: 'f (Hz)',
              ylabel: 'A'
            })
          ]
        };
      },
      [
        'H(z)=frac{(1−z_0 z^{−1})(1−z̄_0 z^{−1})}{(1−p_0 z^{−1})(1−p̄_0 z^{−1})}',
        'H(z)=frac{1−z_0 z^{−1}}{1−p_0 z^{−1}} text{(cas complexe)|(complex case)}',
        'abs(p_0)<1 ⇒ text{stable|stable}'
      ]
    ),
    module(
      'noise',
      'noise',
      '⋮',
      ['Bruit gaussien et SNR', 'Gaussian noise & SNR'],
      [
        'Ajoutez un bruit gaussien reproductible et mesurez le rapport signal sur bruit.',
        'Add reproducible Gaussian noise and measure signal-to-noise ratio.'
      ],
      [
        r('snr', 'SNR cible', 'Target SNR', -10, 30, 1, 10, 'dB'),
        r('f', 'Fréquence', 'Frequency', 5, 40, 1, 10, 'Hz')
      ],
      [
        'Bruit blanc indépendant généré avec une graine fixe. Le SNR empirique diffère légèrement du SNR cible, car le bruit est un échantillon fini.',
        'Independent white noise generated using a fixed seed. Empirical SNR differs slightly from the target because the noise is a finite sample.'
      ],
      s => {
        const fs = 512,
          x = d.samples(t => d.sine(s.f, t), fs, 512),
          { noisy, noise } = m.addNoise(x, s.snr);
        return {
          metrics: [
            [
              tr('SNR mesuré', 'Measured SNR'),
              (10 * Math.log10(m.power(x) / m.power(noise))).toFixed(2) + ' dB'
            ],
            [tr('Puissance bruit', 'Noise power'), m.power(noise).toFixed(4)]
          ],
          plots: [
            chart(
              tr('Original et bruité', 'Original and noisy'),
              'x / y',
              [line(xy(noisy, fs), B, 'line', { alpha: 0.6 }), line(xy(x, fs))],
              { ylabel: 'A' }
            ),
            chart(
              tr('Spectre bruité', 'Noisy spectrum'),
              '|Y(f)|',
              [line(d.spectrum(noisy, fs), A)],
              { xlabel: 'f (Hz)', ylabel: 'A' }
            )
          ]
        };
      }
    ),
    module(
      'ofdm',
      'digital-mod',
      '⋈',
      ['Orthogonalité OFDM', 'OFDM orthogonality'],
      [
        'Explorez un symbole OFDM réel simplifié avec porteuses espacées de 1/T.',
        'Explore a simplified real OFDM symbol with carriers spaced by 1/T.'
      ],
      [
        r('n', 'Sous-porteuses', 'Subcarriers', 2, 8, 1, 4),
        r('df', 'Espacement', 'Spacing', 10, 100, 5, 25, 'Hz')
      ],
      [
        'Démonstration de porteuses cosinus à symboles unitaires, sans préfixe cyclique ni modulation QAM complexe. L’espacement et la durée garantissent l’orthogonalité sur la fenêtre d’observation.',
        'Cosine carrier demonstration with unit symbols, no cyclic prefix or complex QAM modulation. Spacing and duration guarantee orthogonality over the observation interval.'
      ],
      s => {
        const { time, carrier, sum } = m.ofdmSymbol(s.n, s.df),
          fs = 256 * s.df;
        return {
          metrics: [
            ['Δf', s.df + ' Hz'],
            ['T', (1000 / s.df).toFixed(1) + ' ms'],
            ['N', s.n]
          ],
          plots: [
            chart(
              tr('Sous-porteuses et somme', 'Carriers and sum'),
              'x(t)',
              [
                ...carrier.map((p, i) => line(xy(p, fs), i % 2 ? B : A, 'line', { alpha: 0.45 })),
                line(xy(sum, fs), C)
              ],
              { ylabel: 'A' }
            ),
            chart(
              tr('Spectre des sous-porteuses', 'Subcarrier spectrum'),
              '|X(f)|',
              [
                line(
                  d.spectrum(sum, fs).filter(p => p.x <= s.df * (s.n + 2)),
                  B,
                  'stems'
                )
              ],
              { xlabel: 'f (Hz)', ylabel: 'A' }
            )
          ]
        };
      }
    ),
    module(
      'doppler',
      'radio',
      '↔',
      ['Effet Doppler radar', 'Radar Doppler effect'],
      [
        'Estimez le décalage Doppler monostatique à partir de la vitesse de rapprochement et de la porteuse.',
        'Estimate monostatic Doppler shift from closing velocity and carrier frequency.'
      ],
      [
        r('v', 'Vitesse de rapprochement', 'Closing velocity', -60, 60, 1, 20, 'm/s'),
        r('fc', 'Porteuse', 'Carrier', 1, 24, 0.5, 10, 'GHz')
      ],
      [
        'Approximation non relativiste, propagation dans le vide, radar monostatique : f_D = 2v f_c / c. La vitesse de rapprochement v est positive quand la cible approche (vitesse radiale usuelle = −v) ; le Doppler est alors positif. Le signal complexe en bande de base est représenté par ses composantes I et Q.',
        'Nonrelativistic approximation, free-space propagation, monostatic radar: f_D = 2v f_c / c. Closing velocity v is positive when the target approaches (conventional range rate = −v); Doppler is then positive. The complex baseband signal is represented by its I and Q components.'
      ],
      s => {
        const fd = m.doppler(s.v, s.fc * 1e9),
          fs = 20000,
          x = d.samples(t => Math.cos(d.TAU * fd * t), fs, 400),
          q = d.samples(t => d.sine(fd, t), fs, 400);
        return {
          metrics: [
            ['f_D', fd.toFixed(2) + ' Hz'],
            ['λ', ((299792458 / (s.fc * 1e9)) * 100).toFixed(2) + ' cm']
          ],
          plots: [
            chart(
              tr('Signal Doppler en bande de base', 'Baseband Doppler signal'),
              'I / Q',
              [line(xy(x, fs)), line(xy(q, fs), B)],
              { ylim: [-1.1, 1.1], ylabel: 'A' }
            )
          ]
        };
      }
    )
  ];
}
