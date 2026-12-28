import * as d from '../core/dsp.js';
import { xy } from '../core/plot.js';
import { extraModules } from './extra.js';
import { referenceModules } from './reference.js';
import { researchModules } from './research/index.js';
export function makeModules(tr) {
  const C = '#60e5d0',
    B = '#8daaff',
    A = '#f7b76c';
  const line = (data, color = C, mode = 'line', extra = {}) => ({ data, color, mode, ...extra });
  const range = (key, fr, en, min, max, step, value, unit = '') => ({
    key,
    fr,
    en,
    min,
    max,
    step,
    value,
    unit
  });
  const choice = (key, fr, en, options, value) => ({ key, fr, en, options, value });
  const base = [
    {
      id: 'fourier',
      icon: '∿',
      name: ['Analyse de Fourier', 'Fourier analysis'],
      desc: [
        'Décomposez un signal composite en fréquences. Modifiez ses composantes et observez simultanément le signal temporel et son spectre.',
        'Decompose a composite signal into frequencies. Change its components and observe the time signal and spectrum together.'
      ],
      fields: [
        range('f1', 'Fréquence 1', 'Frequency 1', 10, 100, 1, 25, 'Hz'),
        range('f2', 'Fréquence 2', 'Frequency 2', 10, 200, 1, 80, 'Hz'),
        range('amp', 'Amplitude 2', 'Amplitude 2', 0, 1.5, 0.05, 0.6),
        choice('n', 'Taille FFT', 'FFT size', [256, 512, 1024], 1024)
      ],
      formula: 'x(t) = sin(2πf₁t) + A₂ sin(2πf₂t)\nΔf = fₛ / N',
      theory: [
        'La FFT calcule la DFT en O(N log N). Le spectre unilatéral est normalisé par N, doublé hors DC et Nyquist. Une fréquence hors bin produit de la fuite spectrale avec la fenêtre rectangulaire.',
        'The FFT computes the DFT in O(N log N). One-sided amplitudes are normalized by N and doubled except DC and Nyquist. Off-bin frequencies cause leakage with a rectangular window.'
      ],
      run(s) {
        const fs = 1024,
          n = +s.n,
          x = d.samples(t => d.sine(s.f1, t) + s.amp * d.sine(s.f2, t), fs, n);
        const sp = d.spectrum(x, fs);
        return {
          metrics: [
            [tr('Échantillonnage', 'Sampling'), fs + ' Hz'],
            [tr('Espacement des bins', 'FFT bin spacing'), (fs / n).toFixed(2) + ' Hz'],
            ['N', n]
          ],
          plots: [
            {
              title: tr('Signal temporel', 'Time domain'),
              legend: 'x(t)',
              series: [line(xy(x.slice(0, Math.min(n, 256)), fs))],
              opts: { ylim: [-2.6, 2.6], ylabel: 'A' }
            },
            {
              title: tr('Spectre unilatéral', 'One-sided spectrum'),
              legend: '|X(f)|',
              series: [
                line(
                  sp.filter(p => p.x <= 250),
                  B,
                  'stems'
                )
              ],
              opts: { xlim: [0, 250], ylim: [0, 2.6], xlabel: 'f (Hz)', ylabel: 'A' }
            }
          ]
        };
      }
    },
    {
      id: 'sampling',
      icon: '⋮',
      name: ['Échantillonnage', 'Sampling & aliasing'],
      desc: [
        'Visualisez la fréquence de Nyquist et le repliement spectral quand le débit d’échantillonnage est insuffisant.',
        'Explore Nyquist frequency and aliasing when sampling is too slow.'
      ],
      fields: [
        range('f', 'Fréquence du signal', 'Signal frequency', 5, 100, 1, 35, 'Hz'),
        range('fs', 'Fréquence d’échantillonnage', 'Sampling rate', 10, 240, 1, 50, 'Hz')
      ],
      formula: 'fₛ > 2fₘₐₓ\nf_alias = | ((f + fₛ/2) mod fₛ) − fₛ/2 |',
      theory: [
        'Pour un sinus pur, les échantillons peuvent être indiscernables de ceux d’un autre sinus. À Nyquist, la phase peut rendre le signal invisible. La reconstruction affichée est une sinusoïde équivalente, pas une interpolation sinc générale.',
        'Samples of a pure sine may be indistinguishable from another sine. At Nyquist, phase can make the signal invisible. The equivalent sinusoid shown is not a general sinc reconstruction.'
      ],
      run(s) {
        const signed = ((((s.f + s.fs / 2) % s.fs) + s.fs) % s.fs) - s.fs / 2;
        const duration = 0.25;
        const original = xy(
            d.samples(t => d.sine(s.f, t), 2000, 501),
            2000
          ),
          sampled = xy(
            d.samples(t => d.sine(s.f, t), s.fs, Math.floor(duration * s.fs) + 1),
            s.fs
          ),
          recon = xy(
            d.samples(t => d.sine(signed, t), 2000, 501),
            2000
          );
        return {
          metrics: [
            ['Nyquist', (s.fs / 2).toFixed(1) + ' Hz'],
            [tr('Fréquence repliée', 'Alias frequency'), d.alias(s.f, s.fs).toFixed(1) + ' Hz'],
            [
              tr('État', 'Status'),
              s.fs > 2 * s.f ? tr('Correct', 'Safe') : tr('Sous-échant.', 'Undersampled')
            ]
          ],
          plots: [
            {
              title: tr('Continu, échantillons et alias', 'Continuous, samples & alias'),
              legend: tr(
                'Vert : original · Bleu : échantillons · Orange : alias',
                'Green: original · Blue: samples · Amber: alias'
              ),
              series: [
                line(original, C),
                line(recon, A, 'line', { alpha: 0.75 }),
                line(sampled, B, 'dots', { radius: 3.5 })
              ],
              opts: { xlim: [0, duration], ylim: [-1.2, 1.2], ylabel: 'A' }
            }
          ]
        };
      }
    },
    {
      id: 'filters',
      icon: '≋',
      name: ['Filtres numériques', 'Digital filters'],
      desc: [
        'Séparez un signal lent d’une interférence haute fréquence avec un filtre récursif du premier ordre.',
        'Separate a low-frequency signal from high-frequency interference with a first-order recursive filter.'
      ],
      fields: [
        range('fc', 'Coupure nominale', 'Nominal cutoff', 2, 100, 1, 15, 'Hz'),
        range('noise', 'Amplitude parasite', 'Interference amplitude', 0, 1.5, 0.05, 0.75),
        choice(
          'mode',
          'Filtre',
          'Filter',
          [
            ['lp', 'Passe-bas', 'Low-pass'],
            ['hp', 'Passe-haut', 'High-pass']
          ],
          'lp'
        )
      ],
      formula: 'α = e^(−2πf_c/fₛ)\ny[n] = αy[n−1] + (1−α)x[n]',
      theory: [
        'Le passe-bas est un IIR causal à un pôle, initialisé à zéro. Le passe-haut est le résidu x−y. La coupure nominale approche la coupure −3 dB analogique lorsque f_c est faible devant fₛ. Le transitoire initial est conservé.',
        'The low-pass is a causal one-pole IIR initialized to zero. The high-pass is the residual x−y. Nominal cutoff approximates the analog −3 dB cutoff when f_c is small relative to fₛ. Startup transient is retained.'
      ],
      run(s) {
        const fs = 1000,
          x = d.samples(t => d.sine(5, t) + s.noise * d.sine(80, t), fs, 1000),
          y = (s.mode === 'lp' ? d.lowpass : d.highpass)(x, fs, s.fc),
          a = Math.exp((-d.TAU * s.fc) / fs),
          response = Array.from({ length: 251 }, (_, f) => {
            const w = (d.TAU * f) / fs,
              den = 1 + a * a - 2 * a * Math.cos(w);
            const mag =
              s.mode === 'lp'
                ? (1 - a) / Math.sqrt(den)
                : (a * Math.sqrt(2 - 2 * Math.cos(w))) / Math.sqrt(den);
            return { x: f, y: 20 * Math.log10(Math.max(1e-4, mag)) };
          });
        return {
          metrics: [
            ['fₛ', '1000 Hz'],
            ['α', a.toFixed(4)],
            [tr('Coupure nominale', 'Nominal cutoff'), s.fc + ' Hz']
          ],
          plots: [
            {
              title: tr('Entrée et sortie', 'Input & output'),
              legend: tr('Bleu : entrée · Vert : sortie', 'Blue: input · Green: output'),
              series: [
                line(xy(x.slice(0, 500), fs), B, 'line', { alpha: 0.55 }),
                line(xy(y.slice(0, 500), fs))
              ],
              opts: { ylim: [-2.6, 2.6], ylabel: 'A' }
            },
            {
              title: tr('Réponse en fréquence', 'Frequency response'),
              legend: '20 log₁₀ |H(f)|',
              series: [line(response, A)],
              opts: { xlim: [0, 250], ylim: [-60, 5], xlabel: 'f (Hz)', ylabel: 'dB' }
            }
          ]
        };
      }
    },
    {
      id: 'convolution',
      icon: '⊛',
      name: ['Convolution', 'Convolution'],
      desc: [
        'Faites glisser une réponse impulsionnelle et observez la somme pondérée qui produit chaque échantillon de sortie.',
        'Slide an impulse response and observe the weighted sum producing each output sample.'
      ],
      fields: [
        range('len', 'Longueur du noyau', 'Kernel length', 1, 12, 1, 5),
        range('k', 'Indice de sortie', 'Output index', 0, 30, 1, 9)
      ],
      formula: 'y[n] = Σₖ x[k] h[n−k]\nL_y = L_x + L_h − 1',
      theory: [
        'Le noyau est une moyenne glissante de gain DC unitaire. Le signal est prolongé par zéro. La courbe orange est obtenue par convolution linéaire complète.',
        'The kernel is a moving average with unit DC gain. The signal is zero-padded. The amber curve is the full linear convolution.'
      ],
      run(s) {
        const x = Array.from({ length: 20 }, (_, i) => (i >= 5 && i <= 12 ? 1 : 0)),
          h = Array(s.len).fill(1 / s.len),
          y = d.convolve(x, h),
          overlap = Array.from({ length: 31 }, (_, i) => ({ x: i, y: h[s.k - i] || 0 }));
        return {
          metrics: [
            [tr('Longueur sortie', 'Output length'), y.length],
            ['Σ h[k]', h.reduce((a, b) => a + b, 0).toFixed(2)],
            ['y[' + s.k + ']', (y[s.k] || 0).toFixed(3)]
          ],
          plots: [
            {
              title: tr('Signal et noyau retourné', 'Signal & flipped kernel'),
              legend: 'x[k] · h[n−k]',
              series: [line(xy(x), B, 'stems'), line(overlap, C, 'stems')],
              opts: { xlim: [0, 30], ylim: [0, 1.15], xlabel: 'k', ylabel: 'A' }
            },
            {
              title: tr('Sortie de convolution', 'Convolution output'),
              legend: 'y[n]',
              series: [
                line(xy(y), A, 'stems'),
                line([{ x: s.k, y: y[s.k] || 0 }], C, 'dots', { radius: 6 })
              ],
              opts: { xlim: [0, 30], ylim: [0, 1.15], xlabel: 'n', ylabel: 'A' }
            }
          ]
        };
      }
    },
    {
      id: 'modulation',
      icon: '≈',
      name: ['Modulation AM / FM', 'AM / FM modulation'],
      desc: [
        'Comparez la modulation d’amplitude et de fréquence sur une porteuse sinusoïdale, dans les domaines temporel et fréquentiel.',
        'Compare amplitude and frequency modulation of a sine carrier in time and frequency.'
      ],
      fields: [
        choice('mode', 'Modulation', 'Modulation', ['AM', 'FM'], 'AM'),
        range('fc', 'Porteuse', 'Carrier', 50, 200, 5, 100, 'Hz'),
        range('fm', 'Message', 'Message', 5, 20, 1, 10, 'Hz'),
        range('index', 'Indice AM / β FM', 'AM index / FM β', 0, 2, 0.05, 0.7)
      ],
      formula: 'AM : [1 + m sin(2πfₘt)] cos(2πf_ct)\nFM : cos(2πf_ct + β sin(2πfₘt))',
      theory: [
        'AM avec m > 1 produit une surmodulation d’enveloppe. En FM, la déviation de fréquence maximale vaut βfₘ. Spectre calculé sur 1 s à 2048 Hz ; fenêtre rectangulaire.',
        'AM with m > 1 yields envelope overmodulation. In FM maximum frequency deviation equals βfₘ. Spectrum computed over 1 s at 2048 Hz using a rectangular window.'
      ],
      run(s) {
        const fs = 2048,
          y = d.samples(
            t => (s.mode === 'AM' ? d.am(t, s.fc, s.fm, s.index) : d.fm(t, s.fc, s.fm, s.index)),
            fs,
            fs
          ),
          msg = d.samples(t => d.sine(s.fm, t), fs, 512);
        return {
          metrics: [
            ['f_c', s.fc + ' Hz'],
            ['f_m', s.fm + ' Hz'],
            [
              s.mode === 'AM' ? tr('Indice AM', 'AM index') : tr('Déviation FM', 'FM deviation'),
              s.mode === 'AM' ? s.index.toFixed(2) : (s.index * s.fm).toFixed(1) + ' Hz'
            ]
          ],
          plots: [
            {
              title: tr('Signal modulé', 'Modulated signal'),
              legend: tr('Vert : modulé · Bleu : message', 'Green: modulated · Blue: message'),
              series: [
                line(xy(y.slice(0, 512), fs)),
                line(xy(msg, fs), B, 'line', { alpha: 0.65 })
              ],
              opts: { ylim: [-3.1, 3.1], ylabel: 'A' }
            },
            {
              title: tr('Spectre', 'Spectrum'),
              legend: '|X(f)|',
              series: [
                line(
                  d.spectrum(y, fs).filter(p => p.x <= 350),
                  A,
                  'stems'
                )
              ],
              opts: { xlim: [0, 350], ylim: [0, 1.6], xlabel: 'f (Hz)', ylabel: 'A' }
            }
          ]
        };
      }
    },
    {
      id: 'qam',
      icon: '⠿',
      name: ['Constellation QAM', 'QAM constellation'],
      desc: [
        'Observez les symboles QPSK/4-QAM, 16-QAM et 64-QAM dans le plan I/Q et mesurez les erreurs dues au bruit blanc gaussien.',
        'Explore QPSK/4-QAM, 16-QAM and 64-QAM symbols in the I/Q plane and measure errors caused by Gaussian noise.'
      ],
      fields: [
        choice('order', 'Ordre M', 'Order M', [4, 16, 64], 16),
        range('snr', 'Rapport Eₛ/N₀', 'Eₛ/N₀', 0, 30, 1, 15, 'dB')
      ],
      formula: 'E[|s|²] = 1\nσ² = 1 / (2 × 10^(Eₛ/N₀ / 10))\nSER = erreurs symboles / N',
      theory: [
        'Constellation carrée normalisée à énergie moyenne unité. Bruit I et Q indépendant, gaussien et déterministe par graine fixe. Décision au plus proche point. SER empirique sur 1024 symboles, pas un BER ni un modèle de canal radio complet.',
        'Square constellation normalized to unit mean energy. Independent Gaussian I/Q noise with a fixed seed. Nearest-neighbor decision. Empirical SER over 1024 symbols, not BER or a complete radio-channel model.'
      ],
      run(s) {
        const r = d.noisyConstellation(+s.order, s.snr, 1024);
        return {
          metrics: [
            [tr('Bits / symbole', 'Bits / symbol'), Math.log2(+s.order)],
            ['Eₛ/N₀', s.snr + ' dB'],
            ['SER', (100 * r.ser).toFixed(2) + ' %']
          ],
          plots: [
            {
              title: tr('Plan complexe I/Q', 'Complex I/Q plane'),
              legend: tr('Bleu : reçus · Vert : référence', 'Blue: received · Green: reference'),
              series: [
                line(r.points, B, 'dots', { alpha: 0.42, radius: 2 }),
                line(r.reference, C, 'dots', { radius: 5 })
              ],
              opts: {
                xlim: [-3.5, 3.5],
                ylim: [-3.5, 3.5],
                xlabel: 'I',
                ylabel: 'Q',
                scatter: true
              }
            }
          ]
        };
      }
    }
  ];
  const category = {
    fourier: 'frequency',
    sampling: 'digital',
    filters: 'filters',
    convolution: 'systems',
    modulation: 'analog-mod',
    qam: 'digital-mod'
  };
  return [
    ...base.map(m => ({ ...m, chapter: category[m.id] })),
    ...extraModules(tr),
    ...referenceModules(tr),
    ...researchModules(tr)
  ];
}
