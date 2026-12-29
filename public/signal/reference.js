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
const real = (s, fs = 512, duration = 1) => d.samples(s, fs, Math.round(fs * duration));
const P = m.power;
const sin = d.sine,
  cos = (f, t) => Math.cos(d.TAU * f * t);
const complex = (r, i = 0) => ({ r, i }),
  div = (a, b) => {
    const z = b.r * b.r + b.i * b.i;
    return complex((a.r * b.r + a.i * b.i) / z, (a.i * b.r - a.r * b.i) / z);
  };
const cabs = z => Math.hypot(z.r, z.i);
export const chart = (title, legend, series, opts = {}) => ({ title, legend, series, opts });
function result(metrics, ...plots) {
  return { metrics, plots };
}
const genBits = n => Array.from({ length: n }, (_, i) => [1, 0, 1, 1, 0, 0, 1, 0][i % 8]);
const stem = (x, color = C) => line(xy(x), color, 'stems');
export function referenceModules(tr) {
  const a = [];
  const add = (id, chapter, icon, name, desc, fields, math, theory, run) =>
    a.push({ id, chapter, icon, name, desc, fields, math, theory, run });
  const time = (title, x, fs = 512, opts = {}, other = []) =>
    chart(title, 'x(t)', [line(xy(x, fs)), ...other], { ylabel: 'A', ...opts });
  const spec = (x, fs, title) =>
    chart(title, '|X(f)|', [line(d.spectrum(x, fs), B)], { xlabel: 'f (Hz)', ylabel: 'A' });
  // 5 foundational experiments.
  add(
    'standard',
    'basics',
    '∿',
    ['Signaux usuels', 'Standard waveforms'],
    [
      'Comparez les formes périodiques et leur contenu spectral.',
      'Compare periodic waveforms and their spectral content.'
    ],
    [
      ch(
        'kind',
        'Forme',
        'Waveform',
        [
          ['square', 'Créneau', 'Square'],
          ['triangle', 'Triangle', 'Triangle'],
          ['saw', 'Dent de scie', 'Sawtooth']
        ],
        'square'
      ),
      r('f', 'Fréquence', 'Frequency', 1, 20, 1, 5, 'Hz')
    ],
    [
      'u=ft−floor(ft)',
      'x_{square}=1 si u<0.5,−1 sinon',
      'x_{triangle}=1−4 abs(u−0.5)',
      'x_{saw}=2u−1'
    ],
    [
      'Les formes sont idéales, échantillonnées ; les discontinuités entraînent des harmoniques et du repliement au-delà de Nyquist.',
      'Ideal sampled waveforms; discontinuities produce harmonics and aliasing above Nyquist.'
    ],
    s => {
      const x = real(t => {
        const u = (s.f * t) % 1;
        return s.kind === 'square'
          ? u < 0.5
            ? 1
            : -1
          : s.kind === 'triangle'
            ? 1 - 4 * Math.abs(u - 0.5)
            : 2 * u - 1;
      });
      return result(
        [
          ['f', s.f + ' Hz'],
          ['RMS', Math.sqrt(P(x)).toFixed(3)]
        ],
        time(tr('Signal périodique', 'Periodic waveform'), x),
        spec(x, 512, tr('Spectre', 'Spectrum'))
      );
    }
  );
  add(
    'step',
    'basics',
    '⌜',
    ['Échelon et impulsion', 'Step and impulse'],
    [
      'Observez le décalage d’un échelon et d’une impulsion discrets.',
      'Observe shifts of discrete steps and impulses.'
    ],
    [
      r('delay', 'Retard', 'Delay', 0, 40, 1, 15),
      r('amp', 'Amplitude', 'Amplitude', 0.1, 2, 0.1, 1)
    ],
    ['u[n−k]=1_{n≥k}', 'δ[n−k]=u[n−k]−u[n−k−1]'],
    [
      'L’impulsion de Kronecker vaut 1 uniquement à l’indice choisi. Elle n’est pas une impulsion de Dirac continue.',
      'The Kronecker impulse equals one at the selected index only. It is not a continuous Dirac impulse.'
    ],
    s => {
      const x = Array.from({ length: 48 }, (_, i) => (i >= s.delay ? s.amp : 0)),
        y = Array.from({ length: 48 }, (_, i) => (i === s.delay ? s.amp : 0));
      return result(
        [
          ['k', s.delay],
          ['Σδ', s.amp]
        ],
        chart(tr('Échelon', 'Step'), 'u[n]', [stem(x)], { xlabel: 'n', ylabel: 'A' }),
        chart(tr('Impulsion', 'Impulse'), 'δ[n]', [stem(y, A)], { xlabel: 'n', ylabel: 'A' })
      );
    }
  );
  add(
    'symmetry',
    'basics',
    '↔',
    ['Parité et symétrie', 'Parity and symmetry'],
    [
      'Décomposez un signal en parties paire et impaire.',
      'Decompose a signal into even and odd components.'
    ],
    [
      r('f', 'Fréquence', 'Frequency', 1, 10, 1, 3, 'Hz'),
      r('mix', 'Amplitude impaire', 'Odd amplitude', 0, 2, 0.1, 0.7)
    ],
    ['x_e(t)=frac{x(t)+x(−t)}{2}', 'x_o(t)=frac{x(t)−x(−t)}{2}'],
    [
      'Toute fonction peut être décomposée ainsi ; la partie paire est symétrique et la partie impaire antisymétrique.',
      'Any function admits this decomposition; even is symmetric, odd is antisymmetric.'
    ],
    s => {
      const tt = Array.from({ length: 401 }, (_, i) => (i - 200) / 400),
        even = tt.map(t => ({ x: t, y: cos(s.f, t) })),
        odd = tt.map(t => ({ x: t, y: s.mix * sin(s.f, t) })),
        x = tt.map((t, i) => ({ x: t, y: even[i].y + odd[i].y }));
      return result(
        [['Aₒ', s.mix.toFixed(1)]],
        chart(
          tr('Décomposition paire/impaire', 'Even/odd decomposition'),
          tr('x / pair / impair', 'x / even / odd'),
          [line(x), line(even, B), line(odd, A)],
          { xlabel: 't (s)', ylabel: 'A' }
        )
      );
    }
  );
  add(
    'exponential',
    'basics',
    '↗',
    ['Exponentielle amortie', 'Damped exponential'],
    [
      'Modifiez la constante de décroissance d’une oscillation amortie.',
      'Adjust the decay constant of a damped oscillation.'
    ],
    [
      r('f', 'Fréquence', 'Frequency', 1, 20, 1, 8, 'Hz'),
      r('tau', 'Constante de temps', 'Time constant', 0.05, 1, 0.05, 0.3, 's')
    ],
    ['x(t)=e^{−t/τ} cos(2πft)', 'frac{x_{env}(τ)}{x_{env}(0)}=e^{−1}'],
    [
      'L’enveloppe exponentielle décroît à 1/e de sa valeur initiale après une constante de temps.',
      'The exponential envelope decays to 1/e of its initial value after one time constant.'
    ],
    s => {
      const x = real(t => Math.exp(-t / s.tau) * cos(s.f, t)),
        env = real(t => Math.exp(-t / s.tau));
      return result(
        [['τ', s.tau.toFixed(2) + ' s']],
        time(tr('Oscillation amortie', 'Damped waveform'), x, 512, { ylim: [-1.1, 1.1] }, [
          line(xy(env, 512), A),
          line(
            xy(
              env.map(v => -v),
              512
            ),
            A
          )
        ])
      );
    }
  );
  add(
    'complexmix',
    'basics',
    '⊕',
    ['Interférences et battements', 'Interference & beats'],
    [
      'Deux fréquences proches créent une enveloppe de battement.',
      'Two close frequencies create a beat envelope.'
    ],
    [
      r('f', 'Fréquence centrale', 'Center frequency', 10, 40, 1, 22, 'Hz'),
      r('df', 'Écart fréquentiel', 'Frequency difference', 1, 10, 1, 4, 'Hz')
    ],
    ['sin(2π f_1 t)+sin(2π f_2 t)=2sin(2π f_c t) cos(π Δf t)'],
    [
      'Le battement d’amplitude absolue se répète à la fréquence Δf.',
      'Absolute amplitude beats recur at frequency Δf.'
    ],
    s => {
      const x = real(t => sin(s.f - s.df / 2, t) + sin(s.f + s.df / 2, t)),
        env = real(t => 2 * Math.abs(cos(s.df / 2, t)));
      return result(
        [['Δf', s.df + ' Hz']],
        time(tr('Battements', 'Beats'), x, 512, { ylim: [-2.2, 2.2] }, [
          line(xy(env, 512), A),
          line(
            xy(
              env.map(v => -v),
              512
            ),
            A
          )
        ])
      );
    }
  );
  // 5 frequency analysis.
  add(
    'ctft',
    'frequency',
    '∫',
    ['Transformée de Fourier continue', 'Continuous Fourier transform'],
    [
      'Explorez la dualité rectangle–sinc d’une impulsion rectangulaire.',
      'Explore rectangle–sinc duality of a rectangular pulse.'
    ],
    [r('T', 'Durée', 'Width', 0.1, 1, 0.05, 0.35, 's')],
    ['x(t)=rect(t/T)', 'X(f)=T sinc(fT)'],
    [
      'La paire analytique utilise sinc(u)=sin(πu)/(πu). Le premier zéro est à 1/T.',
      'Analytical pair uses sinc(u)=sin(πu)/(πu). First zero is at 1/T.'
    ],
    s => {
      const x = Array.from({ length: 401 }, (_, i) => {
          const t = (i - 200) / 200;
          return { x: t, y: Math.abs(t) <= s.T / 2 ? 1 : 0 };
        }),
        y = Array.from({ length: 401 }, (_, i) => {
          const f = (i - 200) / 10;
          return { x: f, y: s.T * m.sinc(f * s.T) };
        });
      return result(
        [['1/T', (1 / s.T).toFixed(2) + ' Hz']],
        chart(tr('Rectangle', 'Rectangular pulse'), 'x(t)', [line(x)], {
          xlabel: 't (s)',
          ylabel: 'A'
        }),
        chart(tr('Transformée analytique', 'Analytical transform'), 'X(f)', [line(y, A)], {
          xlabel: 'f (Hz)',
          ylabel: 'A'
        })
      );
    }
  );
  add(
    'stft',
    'frequency',
    '▧',
    ['Spectrogramme STFT', 'STFT spectrogram'],
    [
      'Suivez une fréquence variable dans le temps grâce à des FFT locales.',
      'Track a time-varying frequency with local FFTs.'
    ],
    [
      r('f0', 'Fréquence initiale', 'Starting frequency', 5, 50, 5, 15, 'Hz'),
      r('f1', 'Fréquence finale', 'Ending frequency', 60, 180, 10, 120, 'Hz'),
      ch('n', 'Fenêtre', 'Window', [64, 128, 256], 128)
    ],
    ['X(m,k)=sum{n=0}{N−1} x[n+mH] w[n] e^{−j2πkn/N}'],
    [
      'Fenêtre de Hann périodique et pas N/4, magnitude normalisée par le gain de fenêtre. La carte montre le temps et la fréquence, couleur relative en dB.',
      'Periodic Hann window and hop N/4; magnitude corrected for window gain. The map shows time and frequency, relative dB color.'
    ],
    s => {
      const fs = 512,
        N = +s.n,
        H = N / 4,
        x = real(t => Math.sin(d.TAU * (s.f0 * t + ((s.f1 - s.f0) * t * t) / 2)), fs),
        heat = [];
      for (let i = 0; i + N <= x.length; i += H) {
        const sp = m.windowSpectrum(x.slice(i, i + N), fs, 'hann');
        for (const p of sp)
          heat.push({ x: (i + N / 2) / fs, y: p.x, z: 20 * Math.log10(Math.max(1e-4, p.y)) });
      }
      return result(
        [
          ['Δf', fs / N + ' Hz'],
          ['H', H + ' samples']
        ],
        time(tr('Signal chirp', 'Chirp signal'), x),
        chart(
          tr('Carte temps-fréquence', 'Time-frequency map'),
          '−60 … 0 dB',
          [{ data: heat, mode: 'heatmap', dx: H / fs, dy: fs / N, zmin: -60, zmax: 0 }],
          { xlabel: 't (s)', ylabel: 'f (Hz)', xlim: [0, 1], ylim: [0, 256] }
        )
      );
    }
  );
  add(
    'epicycles',
    'frequency',
    '⟳',
    ['Épicycles de Fourier', 'Fourier epicycles'],
    [
      'Recomposez une trajectoire complexe à partir de vecteurs rotatifs.',
      'Reconstruct a complex trajectory from rotating vectors.'
    ],
    [
      r('phase', 'Position', 'Position', 0, 360, 1, 60, '°'),
      r('a', 'Amplitude harmonique', 'Harmonic amplitude', 0, 0.8, 0.05, 0.35)
    ],
    ['z(θ)=e^{jθ}+a e^{−j3θ}'],
    [
      'Deux coefficients complexes définissent une courbe fermée. Les vecteurs tournent à des vitesses signées différentes ; leur somme donne le tracé.',
      'Two complex coefficients define a closed curve. Vectors rotate in opposite directions and their sum traces the curve.'
    ],
    s => {
      const u = (s.phase * Math.PI) / 180,
        curve = Array.from({ length: 361 }, (_, i) => {
          const t = (d.TAU * i) / 360;
          return {
            x: Math.cos(t) + s.a * Math.cos(-3 * t),
            y: Math.sin(t) + s.a * Math.sin(-3 * t)
          };
        }),
        v = { x: Math.cos(u), y: Math.sin(u) },
        w = { x: v.x + s.a * Math.cos(-3 * u), y: v.y + s.a * Math.sin(-3 * u) };
      return result(
        [
          ['θ', s.phase + '°'],
          ['a', s.a]
        ],
        chart(
          tr('Trajectoire et vecteurs', 'Trajectory and vectors'),
          'Re / Im',
          [line(curve, B), line([{ x: 0, y: 0 }, v, w], C), line([w], A, 'dots', { radius: 6 })],
          { xlim: [-2, 2], ylim: [-2, 2], xlabel: 'Re', ylabel: 'Im', equal: true }
        )
      );
    }
  );
  add(
    'dft',
    'frequency',
    '∑',
    ['DFT et bins', 'DFT & frequency bins'],
    [
      'Visualisez les projections sur un bin spectral sélectionné.',
      'Explore projection on a selected spectral bin.'
    ],
    [
      r('f', 'Fréquence', 'Frequency', 1, 25, 1, 8, 'Hz'),
      r('bin', 'Indice de bin k', 'Bin k', 0, 31, 1, 8)
    ],
    ['X[k]=sum{n=0}{N−1} x[n] e^{−j2πkn/N}'],
    [
      'Une DFT directe sur 64 échantillons, équivalente à une FFT. Le spectre affiché est une amplitude unilatérale normalisée ; le bin numérique est le coefficient DFT brut.',
      'Direct DFT of 64 samples, equivalent to FFT. The displayed spectrum uses one-sided amplitude normalization; the numerical bin is an unnormalized DFT coefficient.'
    ],
    s => {
      const x = real(t => cos(s.f, t), 64),
        p = x.map((v, i) => ({
          x: v * Math.cos((d.TAU * s.bin * i) / 64),
          y: -v * Math.sin((d.TAU * s.bin * i) / 64)
        })),
        re = p.reduce((a, b) => a + b.x, 0),
        im = p.reduce((a, b) => a + b.y, 0);
      return result(
        [
          ['Re X', re.toFixed(2)],
          ['Im X', im.toFixed(2)],
          ['|X|', Math.hypot(re, im).toFixed(2)]
        ],
        chart(
          tr('Projections complexes', 'Complex projections'),
          'x[n]e⁻ʲωⁿ',
          [line(p, C, 'dots')],
          { xlim: [-1.1, 1.1], ylim: [-1.1, 1.1], xlabel: 'Re', ylabel: 'Im', equal: true }
        ),
        spec(x, 64, tr('Spectre', 'Spectrum'))
      );
    }
  );
  add(
    'zeropad',
    'frequency',
    '⊞',
    ['Zero padding et résolution', 'Zero padding & resolution'],
    [
      'Distinguez l’espacement des bins et la résolution physique de deux fréquences.',
      'Distinguish bin spacing from physical resolution of two tones.'
    ],
    [
      r('df', 'Écart des tons', 'Tone separation', 1, 12, 1, 3, 'Hz'),
      ch('n', 'Longueur FFT', 'FFT length', [128, 256, 512, 1024], 1024)
    ],
    ['Δf_{bin}=frac{f_s}{N_{FFT}}', 'Δf_{obs}≈frac{1}{T_{obs}}'],
    [
      'Le zero padding densifie l’échantillonnage spectral, mais ne prolonge pas l’observation. Gain d’amplitude corrigé par NFFT/Nobs.',
      'Zero padding densifies spectral sampling but does not extend the observation. Amplitude scaled by NFFT/Nobs.'
    ],
    s => {
      const fs = 512,
        N = +s.n,
        L = 128,
        x = real(t => sin(40, t) + sin(40 + s.df, t), fs, L / fs),
        z = x.concat(Array(N - L).fill(0)),
        sp = d.spectrum(z, fs).map(p => ({ ...p, y: (p.y * N) / L }));
      return result(
        [
          ['Δf bins', (fs / N).toFixed(2) + ' Hz'],
          ['1/T', '4 Hz']
        ],
        chart(
          tr('Spectre interpolé', 'Interpolated spectrum'),
          '|X(f)|',
          [
            line(
              sp.filter(p => p.x <= 100),
              B
            )
          ],
          { xlabel: 'f (Hz)', ylabel: 'A' }
        )
      );
    }
  );
  // 4 digitization.
  add(
    'pcm',
    'digital',
    '▦',
    ['Codage PCM', 'PCM encoding'],
    [
      'Convertissez une amplitude en indice entier puis en mot binaire.',
      'Convert amplitude to integer index and binary word.'
    ],
    [
      r('value', 'Amplitude', 'Amplitude', -1, 1, 0.01, 0.37),
      r('bits', 'Bits', 'Bits', 2, 12, 1, 5)
    ],
    ['q=round(frac{(x+1)(2^b−1)}{2})', 'x_q=−1+frac{2q}{2^b−1}'],
    [
      'Codage binaire naturel, niveaux uniformes inclusifs des extrémités.',
      'Natural binary coding with uniform levels including endpoints.'
    ],
    s => {
      const L = 2 ** s.bits,
        q = Math.round(((s.value + 1) * (L - 1)) / 2),
        v = m.quantize(s.value, s.bits),
        bits = q.toString(2).padStart(s.bits, '0');
      return result(
        [
          ['Code', bits],
          ['q', q],
          ['xq', v.toFixed(4)]
        ],
        chart(tr('Mot PCM', 'PCM word'), 'bits', [stem([...bits].map(Number), A)], {
          xlabel: 'bit',
          ylabel: '0/1',
          ylim: [-0.1, 1.2]
        })
      );
    }
  );
  add(
    'reconstruct',
    'digital',
    '⋯',
    ['Reconstruction sinc', 'Sinc reconstruction'],
    [
      'Reconstituez un sinus à partir d’un ensemble fini d’échantillons.',
      'Reconstruct a sinusoid from a finite set of samples.'
    ],
    [
      r('f', 'Fréquence', 'Frequency', 2, 20, 1, 8, 'Hz'),
      r('fs', 'Échantillonnage', 'Sampling rate', 20, 100, 5, 50, 'Hz')
    ],
    ['x_r(t)=sum{k=−∞}{∞} x[k] sinc(f_s t−k)'],
    [
      'Somme sinc tronquée à l’intervalle de mesure ; erreurs aux bords et si Nyquist est violé.',
      'Sinc sum truncated to measurement interval; edge error and aliasing remain.'
    ],
    s => {
      const N = Math.floor(0.5 * s.fs) + 1,
        x = d.samples(t => sin(s.f, t), s.fs, N),
        orig = real(t => sin(s.f, t), 1000, 0.5),
        recon = real(t => x.reduce((a, v, k) => a + v * m.sinc(s.fs * t - k), 0), 1000, 0.5);
      return result(
        [
          ['N', N],
          ['RMSE', Math.sqrt(P(orig.map((v, i) => v - recon[i]))).toFixed(3)]
        ],
        chart(
          tr('Reconstruction', 'Reconstruction'),
          tr('original / sinc / échantillons', 'original / sinc / samples'),
          [line(xy(orig, 1000), B), line(xy(recon, 1000)), line(xy(x, s.fs), A, 'dots')],
          { ylabel: 'A' }
        )
      );
    }
  );
  add(
    'upsample',
    'digital',
    '↑',
    ['Suréchantillonnage', 'Upsampling'],
    [
      'Insérez des zéros entre les échantillons et observez les images spectrales.',
      'Insert zeros between samples and observe spectral images.'
    ],
    [ch('L', 'Facteur', 'Factor', [2, 4, 8], 4), r('f', 'Signal', 'Signal', 5, 30, 1, 15, 'Hz')],
    ['y[n]=x[n/L] si n mod L=0', 'y[n]=0 sinon'],
    [
      'Insertion de zéros uniquement, sans filtre interpolateur. Le signal comporte des images spectrales ; un filtre serait requis pour interpoler.',
      'Zero insertion only, no interpolation filter. Spectral images remain; filtering is required for interpolation.'
    ],
    s => {
      const L = +s.L,
        x = real(t => sin(s.f, t), 128),
        y = Array.from({ length: x.length * L }, (_, i) => (i % L === 0 ? x[i / L] : 0));
      return result(
        [
          ['L', L],
          ['fₛ', 128 * L + ' Hz']
        ],
        time(tr('Échantillons insérés', 'Inserted samples'), y.slice(0, 64 * L), 128 * L),
        spec(y, 128 * L, tr('Images spectrales', 'Spectral images'))
      );
    }
  );
  add(
    'decimation',
    'digital',
    '↓',
    ['Décimation', 'Decimation'],
    [
      'Réduisez le débit d’échantillonnage et comparez le filtrage anti-repliement.',
      'Reduce sample rate and compare anti-alias filtering.'
    ],
    [
      ch('M', 'Facteur', 'Factor', [2, 4, 8], 4),
      ch(
        'filter',
        'Filtre',
        'Filter',
        [
          ['off', 'Sans filtre', 'No filter'],
          ['on', 'FIR anti-repliement', 'Anti-alias FIR']
        ],
        'on'
      )
    ],
    ['y[n]=x_f[nM]', 'f_{s,out}=frac{f_s}{M}'],
    [
      'Le FIR de Hamming réduit les hautes fréquences mais présente une transition non idéale et un transitoire initial.',
      'The Hamming FIR attenuates high frequencies but has a nonideal transition and initial transient.'
    ],
    s => {
      const M = +s.M,
        fs = 512,
        x = real(t => sin(8, t) + 0.7 * sin(100, t)),
        filt =
          s.filter === 'on'
            ? d.convolve(x, m.firLowpass(63, (0.4 * fs) / M, fs)).slice(0, x.length)
            : x,
        y = filt.filter((_, i) => i % M === 0);
      return result(
        [['fₛ,out', fs / M + ' Hz']],
        time(tr('Décimé', 'Decimated'), y, fs / M),
        spec(y, fs / M, tr('Spectre après décimation', 'Decimated spectrum'))
      );
    }
  );
  // 6 filter experiments, including standard second-order analog prototypes.
  const analogResponse = (kind, fc, Q = 1) =>
    Array.from({ length: 301 }, (_, i) => {
      const f = (i * 200) / 300,
        u = f / fc,
        den = complex(1 - u * u, u / Q),
        num =
          kind === 'band' ? complex(0, u / Q) : kind === 'notch' ? complex(1 - u * u) : complex(1);
      return { x: f, y: cabs(div(num, den)) };
    });
  for (const [id, kind, nm, desc] of [
    [
      'bandpass',
      'band',
      ['Passe-bande', 'Band-pass'],
      [
        'Sélectionnez une bande autour de la fréquence centrale.',
        'Select a band around the center frequency.'
      ]
    ],
    [
      'notch',
      'notch',
      ['Coupe-bande', 'Notch'],
      [
        'Rejetez une fréquence centrale avec un filtre idéal du second ordre.',
        'Reject a center frequency using a second-order prototype.'
      ]
    ]
  ])
    add(
      id,
      'filters',
      '≋',
      nm,
      desc,
      [
        r('fc', 'Centre', 'Center', 10, 100, 5, 50, 'Hz'),
        r('q', 'Facteur Q', 'Quality factor', 0.5, 8, 0.5, 2)
      ],
      kind === 'band'
        ? ['H(s)=frac{s ω_0/Q}{s^2+sω_0/Q+ω_0^2}']
        : ['H(s)=frac{s^2+ω_0^2}{s^2+sω_0/Q+ω_0^2}'],
      [
        'Prototype analogique du second ordre, évalué sur l’axe jω. Ce n’est pas une réalisation numérique.',
        'Second-order analog prototype evaluated on jω; not a digital implementation.'
      ],
      s =>
        result(
          [
            ['f₀', s.fc + ' Hz'],
            ['Q', s.q],
            ['BW', (s.fc / s.q).toFixed(1) + ' Hz']
          ],
          chart(
            tr('Réponse en magnitude', 'Magnitude response'),
            '|H(jω)|',
            [line(analogResponse(kind, s.fc, s.q), A)],
            { xlabel: 'f (Hz)', ylabel: 'A', ylim: [0, 1.15] }
          )
        )
    );
  add(
    'butterworth',
    'filters',
    '≋',
    ['Butterworth', 'Butterworth'],
    [
      'Observez la pente d’un passe-bas analogique maximally flat.',
      'Observe the slope of a maximally flat analog low-pass.'
    ],
    [r('n', 'Ordre', 'Order', 1, 8, 1, 3), r('fc', 'Coupure', 'Cutoff', 10, 100, 5, 50, 'Hz')],
    ['abs(H(jω))=frac{1}{sqrt{1+(ω/ω_c)^{2N}}}'],
    [
      'Réponse en amplitude analytique ; à la coupure, amplitude 1/√2, indépendamment de l’ordre.',
      'Analytical magnitude; cutoff magnitude is 1/√2 for every order.'
    ],
    s => {
      const sp = Array.from({ length: 301 }, (_, i) => ({
        x: i,
        y: 1 / Math.sqrt(1 + (i / s.fc) ** (2 * s.n))
      }));
      return result(
        [
          ['n', s.n],
          ['−3 dB', s.fc + ' Hz']
        ],
        chart(tr('Module de la réponse', 'Magnitude'), '|H|', [line(sp, C)], {
          xlabel: 'f (Hz)',
          ylabel: 'A'
        })
      );
    }
  );
  add(
    'chebyshev',
    'filters',
    '≋',
    ['Chebyshev I', 'Chebyshev I'],
    [
      'Explorez le compromis entre ondulation de bande passante et transition raide.',
      'Explore passband ripple versus sharper transition.'
    ],
    [
      r('n', 'Ordre', 'Order', 1, 8, 1, 4),
      r('ripple', 'Ondulation', 'Ripple', 0.1, 3, 0.1, 1, 'dB')
    ],
    ['abs(H(jω))=frac{1}{sqrt{1+ε^2 T_N(ω/ω_c)^2}}'],
    [
      'Prototype analogique type I. T_N est le polynôme de Chebyshev ; la bande passante est normalisée à 1.',
      'Analog type-I prototype. T_N is a Chebyshev polynomial; passband normalized to 1.'
    ],
    s => {
      const eps = Math.sqrt(10 ** (s.ripple / 10) - 1),
        sp = Array.from({ length: 301 }, (_, i) => {
          const u = i / 100,
            T = u <= 1 ? Math.cos(s.n * Math.acos(u)) : Math.cosh(s.n * Math.acosh(u));
          return { x: u, y: 1 / Math.sqrt(1 + eps * eps * T * T) };
        });
      return result(
        [
          ['ε', eps.toFixed(3)],
          [tr('Ondulation', 'Ripple'), s.ripple.toFixed(1) + ' dB']
        ],
        chart(tr('Magnitude normalisée', 'Normalized magnitude'), '|H|', [line(sp, A)], {
          xlabel: 'f/fc',
          ylabel: 'A',
          ylim: [0, 1.1]
        })
      );
    }
  );
  add(
    'adaptive',
    'filters',
    '↺',
    ['Filtre adaptatif LMS', 'LMS adaptive filter'],
    [
      'Adaptez un coefficient pour identifier un gain inconnu.',
      'Adapt a coefficient to identify an unknown gain.'
    ],
    [
      r('mu', 'Pas LMS', 'LMS step', 0.01, 5, 0.01, 0.15),
      r('gain', 'Gain réel', 'True gain', 0.2, 2, 0.1, 1.4)
    ],
    ['e[n]=d[n]−w[n]x[n]', 'w[n+1]=w[n]+μ e[n]x[n]'],
    [
      'Identification scalaire sans bruit, entrée x[n] = sin(2π·0,13n), coefficient initial nul. L’erreur de coefficient évolue comme ε[n+1] = (1 − μx²[n]) ε[n] : elle décroît à chaque pas si μ < 2/max x² ; au-delà, certaines itérations l’amplifient sans forcément faire diverger l’ensemble. La convergence en moyenne exige μ < 2/E[x²] (= 4 ici). Le verdict affiché est mesuré sur les 100 itérations.',
      'Noiseless scalar identification, input x[n] = sin(2π·0.13n), zero initial coefficient. The coefficient error evolves as ε[n+1] = (1 − μx²[n]) ε[n]: it shrinks at every step if μ < 2/max x²; beyond that, some iterations amplify it without necessarily making the whole run diverge. Mean convergence requires μ < 2/E[x²] (= 4 here). The verdict shown is measured over the 100 iterations.'
    ],
    s => {
      let w = 0,
        peak = 0,
        sq = 0;
      const y = Array.from({ length: 100 }, (_, i) => {
        const x = sin(0.13, i),
          e = s.gain * x - w * x;
        peak = Math.max(peak, x * x);
        sq += x * x;
        w += s.mu * e * x;
        return w;
      });
      const ratio = Math.abs(s.gain - w) / s.gain;
      return result(
        [
          [tr('w final', 'final w'), w.toPrecision(5)],
          [tr('Erreur relative', 'Relative error'), ratio.toExponential(2)],
          ['2 / max x²', (2 / peak).toFixed(3)],
          ['2 / E[x²]', (200 / sq).toFixed(3)],
          [
            tr('Verdict mesuré', 'Measured verdict'),
            ratio < 1 ? tr('Converge', 'Converges') : tr('Diverge', 'Diverges')
          ]
        ],
        chart(
          tr('Convergence', 'Convergence'),
          'w[n]',
          [
            line(xy(y)),
            line(
              [
                { x: 0, y: s.gain },
                { x: 99, y: s.gain }
              ],
              A
            )
          ],
          { xlabel: 'n', ylabel: 'w' }
        )
      );
    }
  );
  add(
    'movingavg',
    'filters',
    '≋',
    ['Moyenne glissante', 'Moving average'],
    [
      'Réduisez le bruit d’un signal avec une moyenne causale.',
      'Reduce signal noise with a causal moving average.'
    ],
    [r('N', 'Longueur', 'Length', 1, 30, 1, 8), r('noise', 'Bruit', 'Noise', 0, 1, 0.05, 0.5)],
    ['y[n]=frac{1}{N} sum{k=0}{N−1} x[n−k]'],
    [
      'Convolution causale avec noyau rectangulaire ; compromis bruit–retard. Signal prolongé par zéro.',
      'Causal convolution with rectangular kernel; noise-delay tradeoff. Zero extension.'
    ],
    s => {
      const g = d.gaussian(23),
        x = real(t => sin(5, t) + s.noise * g()),
        y = d.convolve(x, Array(s.N).fill(1 / s.N)).slice(0, x.length);
      return result(
        [
          ['N', s.N],
          [tr('Retard (éch.)', 'Delay (samples)'), (s.N - 1) / 2]
        ],
        time(tr('Lissage', 'Smoothing'), y, 512, {}, [line(xy(x, 512), B, 'line', { alpha: 0.5 })])
      );
    }
  );
  // 4 linear-system experiments.
  add(
    'stepresponse',
    'systems',
    '↗',
    ['Réponse indicielle', 'Step response'],
    [
      'Explorez la réponse indicielle d’un système du second ordre, sous-amorti ou critique.',
      'Explore the step response of an underdamped or critically damped second-order system.'
    ],
    [
      r('zeta', 'Amortissement', 'Damping ratio', 0.1, 1, 0.05, 0.4),
      r('wn', 'Pulsation naturelle', 'Natural frequency', 2, 20, 1, 8, 'rad/s')
    ],
    [
      'y(t)=1−e^{−ζω_n t}(cos(ω_d t)+frac{ζ}{sqrt{1−ζ^2}}sin(ω_d t))',
      'ω_d=ω_n sqrt{1−ζ^2}',
      'y(t)=1−e^{−ω_n t}(1+ω_n t) si ζ=1'
    ],
    [
      'Second ordre sous-amorti ou critique, conditions initiales nulles. Le cas ζ=1 utilise sa limite analytique.',
      'Underdamped or critically damped second order with zero initial conditions; ζ=1 uses the analytic limit.'
    ],
    s => {
      const z = s.zeta,
        w = s.wn,
        wd = w * Math.sqrt(1 - z * z),
        y = real(
          t =>
            z === 1
              ? 1 - Math.exp(-w * t) * (1 + w * t)
              : 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t)),
          512,
          2
        );
      return result(
        [
          ['ζ', z],
          [tr('Pic', 'Peak'), Math.max(...y).toFixed(3)]
        ],
        time(tr('Réponse à l’échelon', 'Step response'), y, 512)
      );
    }
  );
  add(
    'stability',
    'systems',
    '⌁',
    ['Causalité et stabilité', 'Causality & stability'],
    [
      'Comparez la réponse d’un système récursif lorsque le pôle traverse le cercle unité.',
      'Compare recursive system response as its pole crosses the unit circle.'
    ],
    [r('a', 'Pôle réel', 'Real pole', -1.15, 1.15, 0.05, 0.85)],
    ['h[n]=a^n u[n]', 'sum{n=0}{∞} abs(h[n]) < ∞ si abs(a)<1'],
    [
      'Le modèle causal est BIBO stable si |a|<1. À |a|=1 (pôle sur le cercle unité), le système est marginalement stable : la réponse impulsionnelle reste bornée mais n’est pas absolument sommable, donc il n’est pas BIBO stable.',
      'Causal model is BIBO-stable if |a|<1. At |a|=1 (pole on the unit circle) it is marginally stable: the impulse response stays bounded but is not absolutely summable, so it is not BIBO-stable.'
    ],
    s => {
      const x = Array.from({ length: 40 }, (_, i) => s.a ** i),
        mag = Math.round(Math.abs(s.a) * 1e9) / 1e9;
      return result(
        [
          ['|a|', mag.toFixed(2)],
          [
            'BIBO',
            mag < 1
              ? tr('Stable', 'Stable')
              : mag === 1
                ? tr('Marginal : non BIBO stable', 'Marginal: not BIBO-stable')
                : tr('Instable', 'Unstable')
          ]
        ],
        chart(tr('Réponse impulsionnelle', 'Impulse response'), 'h[n]', [stem(x)], {
          xlabel: 'n',
          ylabel: 'A'
        })
      );
    }
  );
  add(
    'invariance',
    'systems',
    '⇄',
    ['Invariance temporelle', 'Time invariance'],
    [
      'Vérifiez que décaler l’entrée d’un système LTI décale sa sortie.',
      'Verify that shifting the input to an LTI system shifts its output.'
    ],
    [r('k', 'Retard', 'Delay', 0, 12, 1, 6), r('L', 'Noyau', 'Kernel length', 1, 12, 1, 5)],
    ['T(x[n−k])=y[n−k]'],
    [
      'Convolution linéaire par un noyau fixe avec prolongement nul. La différence numérique entre les deux chemins doit être nulle.',
      'Linear convolution with a fixed kernel and zero extension; difference between both paths should be zero.'
    ],
    s => {
      const x = Array.from({ length: 30 }, (_, i) => (i >= 5 && i < 12 ? 1 : 0)),
        h = Array(s.L).fill(1 / s.L),
        y = d.convolve(x, h),
        del = Array(s.k).fill(0),
        a = d.convolve(del.concat(x), h),
        b = del.concat(y);
      return result(
        [
          [
            tr('Erreur max', 'Max error'),
            Math.max(...a.map((v, i) => Math.abs(v - b[i]))).toFixed(8)
          ]
        ],
        chart(
          tr('Chemins équivalents', 'Equivalent paths'),
          tr('T(x décalé) / y décalé', 'T(shifted x) / shifted y'),
          [line(xy(a)), line(xy(b), A, 'dots', { radius: 3 })],
          { xlabel: 'n', ylabel: 'A' }
        )
      );
    }
  );
  add(
    'superposition',
    'systems',
    '⊕',
    ['Linéarité et superposition', 'Linearity & superposition'],
    [
      'Comparez les réponses à la somme et à la somme des réponses.',
      'Compare the response to a sum with the sum of responses.'
    ],
    [
      r('a', 'Coefficient a', 'Coefficient a', 0, 2, 0.1, 1),
      r('b', 'Coefficient b', 'Coefficient b', 0, 2, 0.1, 0.7),
      ch(
        'kind',
        'Système',
        'System',
        [
          ['linear', 'Linéaire', 'Linear'],
          ['square', 'Non linéaire (carré)', 'Nonlinear (square)']
        ],
        'linear'
      )
    ],
    ['T(a x_1+b x_2)=a T(x_1)+b T(x_2)'],
    [
      'Le premier système multiplie par deux ; le second applique un carré, qui viole la superposition sauf cas particuliers.',
      'The first system doubles its input; the second squares it and generally violates superposition.'
    ],
    s => {
      const T = x => (s.kind === 'linear' ? 2 * x : x * x),
        x = real(t => sin(3, t)),
        y = real(t => cos(5, t)),
        u = x.map((v, i) => T(s.a * v + s.b * y[i])),
        v = x.map((w, i) => s.a * T(w) + s.b * T(y[i]));
      return result(
        [['RMSE', Math.sqrt(P(u.map((w, i) => w - v[i]))).toFixed(4)]],
        time(tr('Test de linéarité', 'Linearity test'), u, 512, {}, [line(xy(v, 512), A)])
      );
    }
  );
  // 4 advanced transform experiments.
  add(
    'laplace',
    'transforms',
    '∫',
    ['Transformée de Laplace', 'Laplace transform'],
    [
      'Explorez la transformée d’une exponentielle causale le long de l’axe réel.',
      'Explore the transform of a causal exponential along the real axis.'
    ],
    [
      r('a', 'Décroissance', 'Decay', 0.2, 4, 0.2, 1.2),
      r('sigma', 'Partie réelle s', 'Real part s', 0, 5, 0.25, 1)
    ],
    ['L{e^{−at}u(t)}=frac{1}{s+a}', 'Re(s)>−a'],
    [
      'Paire analytique, évaluée sur s réel positif. La région de convergence s’étend à Re(s)>−a.',
      'Analytical pair evaluated on positive real s. Region of convergence is Re(s)>−a.'
    ],
    s => {
      const x = real(t => Math.exp(-s.a * t), 512, 2),
        z = Array.from({ length: 201 }, (_, i) => ({ x: i / 40, y: 1 / (i / 40 + s.a) }));
      return result(
        [['L(s)', (1 / (s.sigma + s.a)).toFixed(4)]],
        time(tr('Exponentielle', 'Exponential'), x),
        chart(
          tr('Transformée le long de σ', 'Transform along σ'),
          'X(σ)',
          [line(z, A), line([{ x: s.sigma, y: 1 / (s.sigma + s.a) }], C, 'dots', { radius: 6 })],
          { xlabel: 'σ', ylabel: 'X' }
        )
      );
    }
  );
  add(
    'ztransform',
    'transforms',
    '⊙',
    ['Transformée en Z', 'Z transform'],
    [
      'Explorez le développement géométrique de la transformée d’un signal causal.',
      'Explore the geometric expansion of the Z transform of a causal sequence.'
    ],
    [
      r('a', 'Pôle', 'Pole', 0.1, 0.9, 0.05, 0.6),
      r('radius', 'Rayon z', 'Z magnitude', 1, 2, 0.05, 1.2)
    ],
    ['X(z)=sum{n=0}{∞} a^n z^{−n}=frac{1}{1−az^{−1}}', 'abs(z)>abs(a)'],
    [
      'Évaluation sur l’axe réel positif, à un rayon supérieur au rayon du pôle. Le graphe compare la somme finie à la limite exacte.',
      'Evaluation on the positive real axis, at a radius larger than the pole radius. Graph compares partial sums with exact limit.'
    ],
    s => {
      const x = Array.from({ length: 30 }, (_, i) => s.a ** i),
        lim = 1 / (1 - s.a / s.radius);
      let acc = 0;
      const y = x.map((v, i) => (acc += v / s.radius ** i));
      return result(
        [
          ['X(z)', lim.toFixed(5)],
          [tr('Somme partielle (N = 30)', 'Partial sum (N = 30)'), y.at(-1).toFixed(5)]
        ],
        chart(
          tr('Sommes partielles', 'Partial sums'),
          'Xₙ(z)',
          [
            line(xy(y)),
            line(
              [
                { x: 0, y: lim },
                { x: 29, y: lim }
              ],
              A
            )
          ],
          { xlabel: 'N', ylabel: 'X' }
        )
      );
    }
  );
  add(
    'haar',
    'transforms',
    '⋈',
    ['Ondelette de Haar', 'Haar wavelet'],
    [
      'Décomposez un signal en approximations et détails par paires.',
      'Decompose a signal into approximations and details using pairs.'
    ],
    [
      r('f', 'Fréquence', 'Frequency', 1, 8, 1, 3, 'Hz'),
      r('edge', 'Discontinuité', 'Step amplitude', 0, 2, 0.1, 0.8)
    ],
    ['a_k=frac{x[2k]+x[2k+1]}{sqrt{2}}', 'd_k=frac{x[2k]−x[2k+1]}{sqrt{2}}'],
    [
      'Transformée de Haar orthonormale à un niveau ; l’énergie des coefficients égale celle du signal.',
      'One-level orthonormal Haar transform; coefficient energy equals input energy.'
    ],
    s => {
      const x = Array.from({ length: 64 }, (_, i) => sin(s.f, i / 64) + (i >= 32 ? s.edge : 0)),
        a = [],
        b = [];
      for (let i = 0; i < 64; i += 2) {
        a.push((x[i] + x[i + 1]) / Math.SQRT2);
        b.push((x[i] - x[i + 1]) / Math.SQRT2);
      }
      return result(
        [
          [tr('E signal', 'E signal'), m.energy(x).toFixed(3)],
          [tr('E coefficients', 'E coefficients'), (m.energy(a) + m.energy(b)).toFixed(3)]
        ],
        chart(tr('Approximations', 'Approximations'), 'a[k]', [stem(a)], {
          xlabel: 'k',
          ylabel: 'A'
        }),
        chart(tr('Détails', 'Details'), 'd[k]', [stem(b, A)], { xlabel: 'k', ylabel: 'A' })
      );
    }
  );
  add(
    'hilbert',
    'transforms',
    '∿',
    ['Transformée de Hilbert', 'Hilbert transform'],
    [
      'Reliez un cosinus, sa quadrature et son enveloppe analytique.',
      'Relate a cosine, its quadrature and analytic envelope.'
    ],
    [
      r('f', 'Porteuse', 'Carrier', 5, 50, 5, 20, 'Hz'),
      r('a', 'Amplitude', 'Amplitude', 0.2, 2, 0.1, 1),
      ch(
        'kind',
        'Signal',
        'Signal',
        [
          ['cos', 'Cosinus pur', 'Pure cosine'],
          ['am', 'Cosinus modulé AM (3 Hz)', 'AM-modulated cosine (3 Hz)']
        ],
        'cos'
      )
    ],
    ['z[n]=x[n]+j ℋ\\{x\\}[n]', 'Z[k]=2X[k] si 0<k<N/2', 'Z[k]=0 si k>N/2'],
    [
      'H{x} est calculé par FFT : les fréquences positives sont doublées, les négatives annulées (même définition que scipy.signal.hilbert). Le bloc de 512 échantillons est traité comme une période ; un nombre entier de cycles évite les effets de bord. Le déphasage est mesuré sur le bin de la porteuse.',
      'H{x} is computed by FFT: positive frequencies are doubled and negative ones zeroed (same definition as scipy.signal.hilbert). The 512-sample block is treated as one period; an integer number of cycles avoids edge effects. Phase shift is measured on the carrier bin.'
    ],
    s => {
      const fs = 512,
        x = real(t => s.a * (s.kind === 'am' ? 1 + 0.5 * cos(3, t) : 1) * cos(s.f, t), fs),
        z = d.analytic(x),
        envelope = Array.from(z.re, (v, i) => Math.hypot(v, z.im[i])),
        X = d.fft(x),
        Y = d.fft(z.im),
        k = s.f, // carrier bin: N = fs, so bin spacing is 1 Hz
        shift = (Math.atan2(Y.im[k], Y.re[k]) - Math.atan2(X.im[k], X.re[k])) * (180 / Math.PI),
        wrapped = ((((shift + 180) % 360) + 360) % 360) - 180;
      return result(
        [
          [tr('Déphasage H{x} / x', 'Phase shift H{x} / x'), wrapped.toFixed(2) + '°'],
          [tr('Enveloppe moyenne |z|', 'Mean envelope |z|'), m.mean(envelope).toFixed(3)]
        ],
        time(
          tr(
            'Signal, quadrature calculée et enveloppe',
            'Signal, computed quadrature and envelope'
          ),
          x,
          fs,
          {},
          [line(xy(z.im, fs), A), line(xy(envelope, fs), B)]
        )
      );
    }
  );
  // 4 analog modulation.
  for (const [id, nm, desc, fn, formula] of [
    [
      'pm',
      ['Modulation de phase', 'Phase modulation'],
      [
        'Modifiez la phase de la porteuse par un message sinusoïdal.',
        'Modulate carrier phase with a sinusoidal message.'
      ],
      (t, s) => Math.cos(d.TAU * 80 * t + s.index * cos(s.fm, t)),
      ['x(t)=cos(2πf_c t+β cos(2πf_m t))']
    ],
    [
      'dsb',
      ['Double bande sans porteuse', 'DSB-SC'],
      [
        'Observez les deux bandes latérales sans composante porteuse.',
        'Observe both sidebands without carrier.'
      ],
      (t, s) => s.index * cos(s.fm, t) * cos(80, t),
      ['x(t)=m(t) cos(2πf_c t)']
    ]
  ])
    add(
      id,
      'analog-mod',
      '≈',
      nm,
      desc,
      [
        r('fm', 'Message', 'Message', 2, 20, 1, 10, 'Hz'),
        r('index', 'Indice / amplitude', 'Index / amplitude', 0, 2, 0.05, 0.8)
      ],
      formula,
      [
        'Modèle idéal en temps discret, porteuse 80 Hz, échantillonnage 1024 Hz, une seconde observée.',
        'Ideal discrete-time model, 80 Hz carrier, 1024 Hz sampling, one second observed.'
      ],
      s => {
        const fs = 1024,
          x = real(t => fn(t, s), fs);
        return result(
          [
            ['f_c', '80 Hz'],
            ['f_m', s.fm + ' Hz']
          ],
          time(tr('Signal modulé', 'Modulated signal'), x, fs),
          spec(x, fs, tr('Spectre', 'Spectrum'))
        );
      }
    );
  const modFields = [
    r('fm', 'Message', 'Message', 2, 20, 1, 10, 'Hz'),
    r('index', 'Indice / amplitude', 'Index / amplitude', 0, 2, 0.05, 0.8)
  ];
  add(
    'ssb',
    'analog-mod',
    '≈',
    ['Bande latérale unique', 'Single-sideband modulation'],
    [
      'Supprimez une bande latérale par la méthode de déphasage (transformée de Hilbert du message).',
      'Suppress one sideband with the phasing method (Hilbert transform of the message).'
    ],
    [
      ...modFields,
      ch(
        'side',
        'Bande conservée',
        'Kept sideband',
        [
          ['usb', 'Supérieure (BLU+)', 'Upper (USB)'],
          ['lsb', 'Inférieure (BLU−)', 'Lower (LSB)']
        ],
        'usb'
      )
    ],
    ['x(t)=m(t) cos(ω_c t) ∓ ℋ\\{m\\}(t) sin(ω_c t)', 'm(t)=a cos(ω_m t)'],
    [
      'Méthode de déphasage : H{m} est calculé par FFT, puis combiné en quadrature avec la porteuse 80 Hz (signe − : bande supérieure, + : bande inférieure). La réjection de la bande opposée est mesurée sur le spectre ; elle n’est limitée ici que par l’arrondi numérique, car le Hilbert est idéal. Un Hilbert FIR réel la limiterait.',
      'Phasing method: H{m} is computed by FFT and combined in quadrature with the 80 Hz carrier (− sign: upper sideband, +: lower). Opposite-sideband rejection is measured on the spectrum; here only floating-point rounding limits it, because the Hilbert transform is ideal. A practical FIR Hilbert would limit it.'
    ],
    s => {
      const fs = 1024,
        msg = real(t => s.index * cos(s.fm, t), fs),
        hm = d.analytic(msg).im,
        sign = s.side === 'usb' ? -1 : 1,
        x = msg.map((v, i) => v * cos(80, i / fs) + sign * hm[i] * sin(80, i / fs)),
        sp = d.spectrum(x, fs),
        band = (lo, hi) => sp.filter(p => p.x > lo && p.x < hi).reduce((a, p) => a + p.y ** 2, 0),
        upper = band(80, 512),
        lower = band(0, 80),
        kept = s.side === 'usb' ? upper : lower,
        other = s.side === 'usb' ? lower : upper,
        rejection = kept > 0 ? 10 * Math.log10(Math.max(other, 1e-30) / kept) : null;
      return result(
        [
          ['f_c', '80 Hz'],
          [tr('Raie conservée', 'Kept line'), 80 + (s.side === 'usb' ? 1 : -1) * s.fm + ' Hz'],
          [
            tr('Bande opposée', 'Opposite sideband'),
            rejection === null ? '—' : Math.max(rejection, -300).toFixed(1) + ' dB'
          ]
        ],
        time(tr('Signal BLU', 'SSB signal'), x, fs),
        spec(x, fs, tr('Spectre', 'Spectrum'))
      );
    }
  );
  add(
    'envelope',
    'analog-mod',
    '≈',
    ['Détection d’enveloppe AM', 'AM envelope detection'],
    [
      'Comparez un détecteur crête à diode et RC avec l’enveloppe de Hilbert et le message attendu.',
      'Compare a diode-RC peak detector with the Hilbert envelope and the expected message.'
    ],
    [
      ...modFields,
      ch(
        'detector',
        'Détecteur',
        'Detector',
        [
          ['rc', 'Diode + RC', 'Diode + RC'],
          ['hilbert', 'Enveloppe de Hilbert', 'Hilbert envelope']
        ],
        'rc'
      ),
      r('tau', 'Constante RC', 'RC time constant', 2, 50, 1, 8, 'ms')
    ],
    [
      'x(t)=[1+μ cos(ω_m t)] cos(ω_c t)',
      'v[n]=max(x[n], v[n−1] e^{−T_s/τ})',
      'E[n]=abs(x[n]+j ℋ\\{x\\}[n])'
    ],
    [
      'Détecteur crête idéal : la diode charge instantanément, puis le condensateur se décharge avec τ = RC. τ trop petit : ondulation à la porteuse ; τ trop grand : écrêtage diagonal. L’enveloppe de Hilbert donne |1+μ cos|, si bien que la surmodulation (μ > 1) déforme le message quel que soit le détecteur. Porteuse 80 Hz, fₛ = 1024 Hz.',
      'Ideal peak detector: the diode charges instantly, then the capacitor discharges with τ = RC. Too small τ: carrier ripple; too large τ: diagonal clipping. The Hilbert envelope is |1+μ cos|, so overmodulation (μ > 1) distorts the message whatever the detector. 80 Hz carrier, fₛ = 1024 Hz.'
    ],
    s => {
      const fs = 1024,
        x = real(t => (1 + s.index * cos(s.fm, t)) * cos(80, t), fs),
        expected = real(t => 1 + s.index * cos(s.fm, t), fs),
        decay = Math.exp(-1 / (fs * s.tau * 1e-3));
      let v = 0;
      const detected =
        s.detector === 'rc'
          ? x.map(sample => (v = Math.max(sample, v * decay)))
          : (z => Array.from(z.re, (q, i) => Math.hypot(q, z.im[i])))(d.analytic(x));
      const error = Math.sqrt(P(detected.map((q, i) => q - expected[i])));
      return result(
        [
          [tr('Écart RMS au message', 'RMS error to message'), error.toFixed(4)],
          ['μ', s.index.toFixed(2)],
          [tr('Surmodulation', 'Overmodulation'), s.index > 1 ? tr('Oui', 'Yes') : tr('Non', 'No')]
        ],
        time(tr('Signal AM et enveloppe détectée', 'AM signal and detected envelope'), x, fs, {}, [
          line(xy(expected, fs), B, 'line', { alpha: 0.8 }),
          line(xy(detected, fs), A)
        ])
      );
    }
  );
  // 6 digital-modulation experiments.
  for (const [id, nm, mod, formula] of [
    ['ask', ['ASK', 'ASK'], (b, t, s) => b * cos(10, t), ['x(t)=b_k cos(2π f_c t)']],
    ['fsk', ['FSK', 'FSK'], (b, t, s) => cos(b ? 18 : 8, t), ['x(t)=cos(2π f_{b_k} t)']],
    [
      'bpsk',
      ['BPSK', 'BPSK'],
      (b, t, s) => (2 * b - 1) * cos(10, t),
      ['x(t)=(2b_k−1) cos(2π f_c t)']
    ]
  ])
    add(
      id,
      'digital-mod',
      '⋈',
      nm,
      [
        'Visualisez le passage des bits à une modulation de porteuse.',
        'Visualize conversion from bits to carrier modulation.'
      ],
      [
        r('rate', 'Débit symbole', 'Symbol rate', 1, 5, 1, 2, 'baud'),
        r('length', 'Durée observation', 'Observation duration', 1, 4, 1, 2, 's')
      ],
      formula,
      [
        'Séquence binaire périodique déterministe, symboles rectangulaires. La FSK est une commutation de fréquence sans maintien explicite de la phase.',
        'Deterministic repeating binary sequence, rectangular symbols. FSK switches frequency without explicit continuous-phase control.'
      ],
      s => {
        const fs = 512,
          b = genBits(64),
          bits = real(t => b[Math.floor(t * s.rate) % b.length], fs, s.length),
          x = real(t => mod(b[Math.floor(t * s.rate) % b.length], t, s), fs, s.length);
        return result(
          [
            [tr('Débit', 'Rate'), s.rate + ' baud'],
            ['Bits', s.rate * s.length]
          ],
          time(tr('Porteuse modulée', 'Modulated carrier'), x, fs, {}, [line(xy(bits, fs), A)])
        );
      }
    );
  add(
    'qam256',
    'digital-mod',
    '⠿',
    ['256-QAM', '256-QAM'],
    [
      'Observez les 256 symboles et l’effet du bruit sur la constellation dense.',
      'Explore 256 symbols and the effect of noise on a dense constellation.'
    ],
    [r('snr', 'Eₛ/N₀', 'Eₛ/N₀', 5, 40, 1, 25, 'dB')],
    [
      's=frac{a+jb}{sqrt{170}}',
      'σ^2=frac{1}{2⋅10^{(E_s/N_0)_{dB}/10}}',
      'P_s=1−(1−2(1−frac{1}{sqrt{M}}) Q(sqrt{frac{3E_s}{(M−1)N_0}}))^2'
    ],
    [
      'Constellation carrée uniforme normalisée (énergie moyenne 1), bruit AWGN de variance σ² par dimension, décision au point le plus proche (seuils à mi-distance). 10 240 symboles (chaque point 40 fois) ; le TES mesuré est comparé à la formule théorique de la M-QAM carrée. Précision limitée par le nombre de symboles aux forts Eₛ/N₀ ; 2 048 symboles bruités sont affichés.',
      'Uniform square normalized constellation (mean energy 1), AWGN of variance σ² per dimension, nearest-point decision (mid-way thresholds). 10,240 symbols (each point 40 times); the measured SER is compared with the square M-QAM theory. Precision is limited by the symbol count at high Eₛ/N₀; 2,048 noisy symbols are displayed.'
    ],
    s => {
      const g = d.gaussian(8),
        k = Math.sqrt(170),
        sig = Math.sqrt(0.5 / 10 ** (s.snr / 10)),
        level = v => Math.max(0, Math.min(15, Math.round((v * k + 15) / 2))),
        p = Array.from({ length: 256 }, (_, i) => ({
          x: (2 * (i % 16) - 15) / k,
          y: (2 * Math.floor(i / 16) - 15) / k
        })),
        total = 256 * 40,
        noisy = [];
      let errors = 0;
      for (let n = 0; n < total; n++) {
        const i = n % 256,
          v = { x: p[i].x + sig * g(), y: p[i].y + sig * g() };
        if (level(v.x) !== i % 16 || level(v.y) !== Math.floor(i / 16)) errors++;
        if (n < 2048) noisy.push(v);
      }
      // Theory for square M-QAM (Proakis): Ps = 1 − (1 − 2(1 − 1/√M) Q(√(3 Es / ((M−1) N0))))².
      const q = x => 0.5 * d.erfc(x / Math.SQRT2),
        es = 10 ** (s.snr / 10),
        theory = 1 - (1 - 2 * (1 - 1 / 16) * q(Math.sqrt((3 * es) / 255))) ** 2;
      return result(
        [
          ['M', 256],
          [tr('bits/symbole', 'bits/symbol'), 8],
          [tr('TES mesuré', 'Measured SER'), (errors / total).toExponential(3)],
          [tr('TES théorique', 'Theoretical SER'), theory.toExponential(3)],
          [tr('Symboles simulés', 'Simulated symbols'), total]
        ],
        chart(
          tr('Constellation', 'Constellation'),
          'I / Q',
          [line(p, C, 'dots'), line(noisy, B, 'dots', { alpha: 0.5 })],
          { xlim: [-2.6, 2.6], ylim: [-2.6, 2.6], xlabel: 'I', ylabel: 'Q', scatter: true }
        )
      );
    }
  );
  add(
    'eye',
    'digital-mod',
    '◇',
    ['Diagramme de l’œil', 'Eye diagram'],
    [
      'Superposez plusieurs intervalles symboles d’un signal NRZ filtré.',
      'Overlay several symbol intervals of a filtered NRZ signal.'
    ],
    [
      r('bw', 'Bande filtre', 'Filter bandwidth', 2, 30, 1, 10, 'Hz'),
      r('noise', 'Bruit', 'Noise', 0, 0.6, 0.05, 0.15)
    ],
    ['y[n]=α y[n−1]+(1−α)x[n]', 'T_s=frac{1}{R_s}'],
    [
      'Débit 8 baud, filtre IIR un pôle et bruit après filtre. Les segments de deux symboles sont superposés.',
      '8 baud, one-pole IIR and noise after filtering. Two-symbol segments are overlaid.'
    ],
    s => {
      const fs = 256,
        L = 32,
        b = Array.from({ length: 64 }, (_, i) => ((i * 17 + i * i * 3) % 23 < 10 ? 1 : -1)),
        x = Array.from({ length: 64 * L }, (_, i) => b[Math.floor(i / L)]),
        g = d.gaussian(7),
        y = d.lowpass(x, fs, s.bw).map(v => v + s.noise * g()),
        curves = Array.from({ length: 30 }, (_, k) =>
          line(xy(y.slice((k + 4) * L, (k + 6) * L), L), C, 'line', { alpha: 0.23 })
        );
      return result(
        [
          ['Rₛ', '8 baud'],
          [tr('Filtre', 'Filter'), s.bw + ' Hz']
        ],
        chart(tr('Œil sur deux symboles', 'Two-symbol eye'), 'y(t)', curves, {
          xlim: [0, 2],
          ylim: [-2, 2],
          xlabel: 't/Ts',
          ylabel: 'A'
        })
      );
    }
  );
  add(
    'hamming',
    'digital-mod',
    '⊞',
    ['Code de Hamming (7,4)', 'Hamming (7,4) code'],
    [
      'Encodez quatre bits, introduisez une erreur et corrigez-la avec le syndrome.',
      'Encode four bits, inject one error and correct it using the syndrome.'
    ],
    [
      r('word', 'Mot 4 bits', '4-bit word', 0, 15, 1, 11),
      r('err', 'Position erreur (0 = aucune)', 'Error position (0 = none)', 0, 7, 1, 5)
    ],
    ['s=H r^T mod 2', 'c=r⊕e_s'],
    [
      'Hamming(7,4) à parité paire, corrige une erreur unique. Deux erreurs ne sont pas corrigées de façon fiable.',
      'Even-parity Hamming(7,4), corrects one error. Two errors cannot be reliably corrected.'
    ],
    s => {
      const bits = s.word.toString(2).padStart(4, '0').split('').map(Number),
        c = [0, 0, bits[0], 0, bits[1], bits[2], bits[3]];
      for (const p of [1, 2, 4]) c[p - 1] = c.reduce((v, b, i) => ((i + 1) & p ? v ^ b : v), 0);
      const rx = c.slice();
      if (s.err) rx[s.err - 1] ^= 1;
      let syndrome = 0;
      for (let i = 0; i < 7; i++) if (rx[i]) syndrome ^= i + 1;
      const corrected = rx.slice();
      if (syndrome) corrected[syndrome - 1] ^= 1;
      return result(
        [
          ['Code', c.join('')],
          ['Syndrome', syndrome],
          [tr('Corrigé', 'Corrected'), corrected.join('')]
        ],
        chart(
          tr('Bits reçus et corrigés', 'Received and corrected bits'),
          'r / c',
          [stem(rx, B), line(xy(corrected), A, 'dots', { radius: 5 })],
          { xlabel: 'bit', ylabel: '0/1', ylim: [-0.1, 1.2] }
        )
      );
    }
  );
  // 5 noise and estimation.
  add(
    'autocorrelation',
    'noise',
    '⊛',
    ['Autocorrélation', 'Autocorrelation'],
    [
      'Retrouvez la périodicité d’un signal bruité à partir de sa corrélation avec lui-même.',
      'Recover periodicity from the autocorrelation of a noisy signal.'
    ],
    [
      r('f', 'Fréquence', 'Frequency', 2, 20, 1, 8, 'Hz'),
      r('noise', 'Bruit', 'Noise', 0, 1, 0.05, 0.4)
    ],
    ['R_{xx}[k]=sum{n=0}{N−1} x[n+k]x[n]'],
    [
      'Corrélation linéaire avec extension nulle, normalisée par R(0). Les pics espacés d’une période indiquent un signal périodique.',
      'Zero-extended linear correlation normalized by R(0); equally spaced peaks indicate periodicity.'
    ],
    s => {
      const g = d.gaussian(43),
        x = real(t => sin(s.f, t) + s.noise * g(), 256),
        z = m.correlate(x, x),
        v = z.find(p => p.x === 0).y;
      return result(
        [['T', (1000 / s.f).toFixed(1) + ' ms']],
        chart(
          tr('Autocorrélation normalisée', 'Normalized autocorrelation'),
          'R[k]/R[0]',
          [line(z.filter(p => Math.abs(p.x) < 128).map(p => ({ x: p.x, y: p.y / v })))],
          { xlabel: tr('retard (échantillons)', 'lag (samples)'), ylabel: 'R' }
        )
      );
    }
  );
  add(
    'wiener',
    'noise',
    '≋',
    ['Filtre de Wiener scalaire', 'Scalar Wiener filter'],
    [
      'Estimez un signal observé avec bruit additif en minimisant l’erreur quadratique.',
      'Estimate a signal observed in additive noise by minimizing mean squared error.'
    ],
    [r('snr', 'SNR', 'SNR', -10, 20, 1, 0, 'dB')],
    ['g=frac{P_x}{P_x+P_w}', 'x̂[n]=g y[n]'],
    [
      'Estimateur linéaire scalaire de moyenne nulle, signal et bruit non corrélés. Puissances empiriques sur un bloc fini.',
      'Scalar linear estimator for zero-mean uncorrelated signal and noise; empirical powers over a finite block.'
    ],
    s => {
      const x = real(t => sin(8, t)),
        { noise, noisy } = m.addNoise(x, s.snr),
        gain = P(x) / (P(x) + P(noise)),
        z = noisy.map(v => gain * v);
      return result(
        [
          ['g', gain.toFixed(3)],
          [tr('EQM entrée', 'MSE in'), P(noise).toFixed(3)],
          [tr('EQM sortie', 'MSE out'), P(x.map((v, i) => v - z[i])).toFixed(3)]
        ],
        time(tr('Mesure et estimation', 'Measurement and estimate'), z, 512, {}, [
          line(xy(noisy, 512), B, 'line', { alpha: 0.5 }),
          line(xy(x, 512), A)
        ])
      );
    }
  );
  add(
    'kalman',
    'noise',
    '⌁',
    ['Filtre de Kalman', 'Kalman filter'],
    [
      'Suivez une position scalaire bruitée avec un filtre à marche aléatoire.',
      'Track a noisy scalar position with a random-walk filter.'
    ],
    [
      r('Q', 'Bruit processus Q', 'Process noise Q', 0.01, 2, 0.01, 0.15),
      r('R', 'Bruit mesure R', 'Measurement noise R', 0.1, 5, 0.1, 1)
    ],
    ['P^- =P+Q', 'K=frac{P^-}{P^-+R}', 'x̂=x̂^-+K(z−x̂^-)', 'P=(1−K)P^-'],
    [
      'Modèle scalaire à transition identité et observation directe. Q/R expriment les variances supposées ; vérité synthétique en mouvement lent.',
      'Scalar identity-transition and direct-observation model. Q/R are assumed variances; synthetic slowly moving ground truth.'
    ],
    s => {
      const g = d.gaussian(19),
        truth = Array.from({ length: 120 }, (_, i) => Math.sin(i / 15) + i / 40),
        z = truth.map(v => v + Math.sqrt(s.R) * g());
      let x = 0,
        Pv = 1,
        K = 0;
      const y = z.map(v => {
        Pv += s.Q;
        K = Pv / (Pv + s.R);
        x += K * (v - x);
        Pv = (1 - K) * Pv;
        return x;
      });
      return result(
        [
          ['K', K.toFixed(3)],
          ['RMSE', Math.sqrt(P(truth.map((v, i) => v - y[i]))).toFixed(3)]
        ],
        chart(
          tr('Position, mesure, estimation', 'Position, measurement, estimate'),
          'z / x̂',
          [line(xy(z), B, 'dots', { alpha: 0.5 }), line(xy(truth), A), line(xy(y))],
          { xlabel: 'n', ylabel: 'position' }
        )
      );
    }
  );
  add(
    'psd',
    'noise',
    '▧',
    ['Densité spectrale de puissance', 'Power spectral density'],
    [
      'Estimez une PSD par moyenne de périodogrammes fenêtrés.',
      'Estimate PSD by averaging windowed periodograms.'
    ],
    [
      r('amp', 'Amplitude ton', 'Tone amplitude', 0, 2, 0.1, 1),
      ch('N', 'Taille segment', 'Segment length', [64, 128, 256], 128)
    ],
    ['S_x[k]=frac{abs(X_w[k])^2}{f_s sum{n=0}{N−1} w[n]^2}'],
    [
      'Welch : fenêtre de Hann périodique, recouvrement 50 %, PSD unilatérale doublée hors DC et Nyquist, unité amplitude²/Hz.',
      'Welch: periodic Hann window, 50% overlap, one-sided PSD doubled except DC and Nyquist, amplitude²/Hz.'
    ],
    s => {
      const fs = 512,
        N = +s.N,
        g = d.gaussian(12),
        x = real(t => s.amp * sin(40, t) + 0.5 * g(), fs, 2),
        w = m.windowWeights(N, 'hann', true),
        norm = fs * m.energy(w),
        acc = Array(N / 2 + 1).fill(0);
      let seg = 0;
      for (let i = 0; i + N <= x.length; i += N / 2) {
        const z = d.fft(x.slice(i, i + N).map((v, j) => v * w[j]));
        acc.forEach(
          (v, k) =>
            (acc[k] += ((z.re[k] ** 2 + z.im[k] ** 2) / norm) * (k === 0 || k === N / 2 ? 1 : 2))
        );
        seg++;
      }
      const y = acc.map((v, k) => ({
        x: (k * fs) / N,
        y: 10 * Math.log10(Math.max(1e-12, v / seg))
      }));
      return result(
        [
          ['Segments', seg],
          ['Δf', fs / N + ' Hz']
        ],
        chart(tr('PSD Welch', 'Welch PSD'), 'dB/Hz', [line(y, A)], {
          xlabel: 'f (Hz)',
          ylabel: 'dB/Hz'
        })
      );
    }
  );
  add(
    'montecarlo',
    'noise',
    '⋮',
    ['Distribution du bruit', 'Noise distribution'],
    [
      'Explorez la distribution d’une séquence gaussienne et sa variance empirique.',
      'Explore the distribution of a Gaussian sequence and its empirical variance.'
    ],
    [
      r('sigma', 'Écart-type', 'Standard deviation', 0.2, 2, 0.1, 1),
      r('n', 'Nombre échantillons', 'Sample count', 100, 2000, 100, 1000)
    ],
    ['p(x)=frac{1}{σ sqrt{2π}} e^{−x^2/(2σ^2)}'],
    [
      'Histogramme de densité avec bins fixes ; la courbe est la densité de probabilité théorique. Les valeurs hors plage sont omises.',
      'Density histogram with fixed bins; curve is theoretical probability density. Values outside range are omitted.'
    ],
    s => {
      const g = d.gaussian(92),
        x = Array.from({ length: s.n }, () => s.sigma * g()),
        bins = 40,
        range = 4 * s.sigma,
        w = (2 * range) / bins,
        count = Array(bins).fill(0);
      x.forEach(v => {
        const i = Math.floor((v + range) / w);
        if (i >= 0 && i < bins) count[i]++;
      });
      const hist = count.map((v, i) => ({ x: -range + (i + 0.5) * w, y: v / (s.n * w) })),
        curve = Array.from({ length: 201 }, (_, i) => {
          const v = -range + (2 * range * i) / 200;
          return {
            x: v,
            y: Math.exp((-v * v) / (2 * s.sigma * s.sigma)) / (s.sigma * Math.sqrt(2 * Math.PI))
          };
        });
      return result(
        [
          [tr('Moyenne', 'Mean'), m.mean(x).toFixed(3)],
          [tr('Variance', 'Variance'), Math.max(0, P(x) - m.mean(x) ** 2).toFixed(3)]
        ],
        chart(tr('Histogramme', 'Histogram'), 'p(x)', [line(hist, B, 'stems'), line(curve, A)], {
          xlabel: 'x',
          ylabel: tr('densité', 'density')
        })
      );
    }
  );
  // 5 audio DSP (visual models only, no protected music or playback).
  add(
    'equalizer',
    'audio',
    '≋',
    ['Égaliseur 3 bandes', 'Three-band equalizer'],
    [
      'Réglez les gains d’un égaliseur spectral de démonstration.',
      'Adjust the gains of a demonstration spectral equalizer.'
    ],
    [
      r('low', 'Graves', 'Bass', -12, 12, 1, 3, 'dB'),
      r('mid', 'Médiums', 'Mid', -12, 12, 1, -2, 'dB'),
      r('high', 'Aigus', 'Treble', -12, 12, 1, 5, 'dB')
    ],
    [
      'H(z)=H_{LS}(z) H_{PK}(z) H_{HS}(z)',
      'A=10^{g_{dB}/40}',
      'α=frac{sin(ω_0)}{2Q}',
      'abs(H_{PK}(e^{jω_0}))=A^2=10^{g_{dB}/20}'
    ],
    [
      'Cascade de trois biquads RBJ (Bristow-Johnson, « Audio EQ Cookbook ») : plateau grave 250 Hz, cloche 800 Hz (Q = 1), plateau aigu 2500 Hz, pente S = 1, fₛ = 8192 Hz. Le signal à trois tons (100, 800 et 3000 Hz) est réellement filtré ; le gain de chaque ton est mesuré sur la seconde moitié du bloc, après le transitoire. Les bandes se recouvrent : le gain mesuré diffère du réglage.',
      'Cascade of three RBJ biquads (Bristow-Johnson, “Audio EQ Cookbook”): 250 Hz low shelf, 800 Hz peaking (Q = 1), 2500 Hz high shelf, slope S = 1, fₛ = 8192 Hz. The three-tone signal (100, 800 and 3000 Hz) is actually filtered; each tone gain is measured on the second half of the block, after the transient. Bands overlap, so measured gain differs from the setting.'
    ],
    s => {
      const fs = 8192,
        ff = [100, 800, 3000],
        sections = [
          d.rbj('lowshelf', fs, 250, s.low),
          d.rbj('peaking', fs, 800, s.mid, 1),
          d.rbj('highshelf', fs, 2500, s.high)
        ],
        input = real(t => ff.reduce((a, f) => a + sin(f, t) / 3, 0), fs),
        output = sections.reduce((x, q) => d.filterIIR(q.b, q.a, x), input),
        half = fs / 2,
        before = d.spectrum(input.slice(half), fs),
        after = d.spectrum(Array.from(output.slice(half)), fs),
        df = fs / half,
        measured = ff.map(f => 20 * Math.log10(after[f / df].y / before[f / df].y)),
        response = Array.from({ length: 401 }, (_, i) => {
          const f = (i * 4000) / 400,
            w = (d.TAU * f) / fs,
            mag = sections.reduce((g, q) => {
              const h = d.freqResponse(q.b, q.a, w);
              return g * Math.hypot(h.re, h.im);
            }, 1);
          return { x: f, y: 20 * Math.log10(mag) };
        });
      const label = (fr, en, g, v) => [tr(fr, en), g + ' dB → ' + v.toFixed(2) + ' dB'];
      return result(
        [
          label('Graves 100 Hz', 'Bass 100 Hz', s.low, measured[0]),
          label('Médiums 800 Hz', 'Mid 800 Hz', s.mid, measured[1]),
          label('Aigus 3000 Hz', 'Treble 3000 Hz', s.high, measured[2])
        ],
        chart(
          tr('Réponse de la cascade', 'Cascade response'),
          '20 log₁₀ |H(f)|',
          [line(response, A)],
          {
            xlim: [0, 4000],
            ylim: [-15, 15],
            xlabel: 'f (Hz)',
            ylabel: 'dB'
          }
        ),
        chart(
          tr('Spectres avant/après', 'Spectra before/after'),
          '|X| / |Y|',
          [
            line(
              before.filter(p => p.y > 0.001),
              B,
              'stems'
            ),
            line(
              after.filter(p => p.y > 0.001),
              C,
              'stems'
            )
          ],
          { xlim: [0, 4000], xlabel: 'f (Hz)', ylabel: 'A' }
        )
      );
    }
  );
  add(
    'denoise',
    'audio',
    '⋯',
    ['Réduction du bruit spectral', 'Spectral noise reduction'],
    [
      'Appliquez un seuil sur les composantes d’un signal synthétique bruité.',
      'Apply a threshold to spectral components of a noisy synthetic signal.'
    ],
    [
      r('snr', 'SNR entrée', 'Input SNR', -5, 20, 1, 5, 'dB'),
      r('threshold', 'Seuil de magnitude', 'Magnitude threshold', 0.01, 0.5, 0.01, 0.12)
    ],
    ['Y[k]=X[k] si abs(X[k])/N≥λ', 'Y[k]=0 sinon'],
    [
      'Seuil dur sur la DFT d’un bloc réel. Reconstitution par transformée inverse ; peut introduire des artefacts et n’est pas un débruiteur vocal complet.',
      'Hard threshold on a real signal DFT block. Inverse reconstruction may introduce artifacts; not a full speech denoiser.'
    ],
    s => {
      const fs = 256,
        x = real(t => sin(20, t) + 0.3 * sin(47, t), fs),
        { noisy, noise } = m.addNoise(x, s.snr),
        z = d.fft(noisy),
        keep = z.re.map((v, k) => (Math.hypot(v, z.im[k]) / fs >= s.threshold ? 1 : 0)),
        y = Array.from({ length: fs }, (_, n) => {
          let v = 0;
          for (let k = 0; k < fs; k++)
            if (keep[k])
              v +=
                z.re[k] * Math.cos((d.TAU * k * n) / fs) - z.im[k] * Math.sin((d.TAU * k * n) / fs);
          return v / fs;
        });
      return result(
        [
          [tr('EQM entrée', 'MSE in'), P(noise).toFixed(3)],
          [tr('EQM sortie', 'MSE out'), P(x.map((v, i) => v - y[i])).toFixed(3)]
        ],
        time(tr('Signal restauré', 'Restored signal'), y, fs, {}, [
          line(xy(noisy, fs), B, 'line', { alpha: 0.4 }),
          line(xy(x, fs), A)
        ])
      );
    }
  );
  add(
    'pitch',
    'audio',
    '∿',
    ['Estimation de hauteur', 'Pitch estimation'],
    [
      'Estimez la fréquence fondamentale par maximum du spectre.',
      'Estimate fundamental frequency using a spectral peak.'
    ],
    [
      r('f', 'Fréquence fondamentale', 'Fundamental frequency', 80, 500, 5, 220, 'Hz'),
      r('harm', 'Harmonique 2', 'Second harmonic', 0, 0.8, 0.05, 0.4)
    ],
    ['f̂=arg max_k abs(X[k]) f_s/N'],
    [
      'Signal synthétique de fondamentale dominante ; estimation par maximum FFT, limitée à l’espacement des bins. Une vraie voix peut nécessiter un estimateur plus robuste.',
      'Synthetic signal with dominant fundamental; FFT peak estimation limited by bin spacing. Real speech may require stronger estimators.'
    ],
    s => {
      const fs = 2048,
        x = real(t => sin(s.f, t) + s.harm * sin(2 * s.f, t), fs),
        sp = d.spectrum(x, fs),
        peak = sp.slice(1).reduce((a, b) => (a.y > b.y ? a : b));
      return result(
        [
          ['f̂', peak.x + ' Hz'],
          [tr('Erreur', 'Error'), Math.abs(peak.x - s.f) + ' Hz']
        ],
        chart(
          tr('Analyse spectrale', 'Spectral analysis'),
          '|X|',
          [line(sp, B), line([peak], A, 'dots', { radius: 7 })],
          { xlim: [0, 1024], xlabel: 'f (Hz)', ylabel: 'A' }
        )
      );
    }
  );
  add(
    'compressor',
    'audio',
    '⌁',
    ['Compression dynamique', 'Dynamic range compression'],
    [
      'Modifiez le seuil et le rapport d’un compresseur statique.',
      'Adjust threshold and ratio of a static compressor.'
    ],
    [
      r('threshold', 'Seuil', 'Threshold', -30, -2, 1, -12, 'dB'),
      r('ratio', 'Taux de compression', 'Ratio', 1, 12, 1, 4)
    ],
    ['L_{out}=L_{in} si L_{in}≤T', 'L_{out}=T+frac{L_{in}−T}{R} sinon'],
    [
      'Courbe statique à genou dur, sans attaque, relâchement ni gain de compensation.',
      'Static hard-knee curve with no attack, release or make-up gain.'
    ],
    s => {
      const x = Array.from({ length: 81 }, (_, i) => -80 + i),
        y = x.map(v => ({
          x: v,
          y: v <= s.threshold ? v : s.threshold + (v - s.threshold) / s.ratio
        }));
      return result(
        [
          ['T', s.threshold + ' dB'],
          ['R', s.ratio + ':1']
        ],
        chart(
          tr('Courbe de transfert', 'Transfer curve'),
          tr('entrée / sortie', 'input / output'),
          [
            line(
              x.map(v => ({ x: v, y: v })),
              B
            ),
            line(y, A)
          ],
          {
            xlabel: tr('niveau d’entrée (dB)', 'input level (dB)'),
            ylabel: tr('niveau de sortie (dB)', 'output level (dB)'),
            xlim: [-80, 0],
            ylim: [-80, 0]
          }
        )
      );
    }
  );
  add(
    'audiofft',
    'audio',
    '≋',
    ['Analyse audio multiton', 'Multitone audio analysis'],
    [
      'Comparez trois tons synthétiques dans le temps et la fréquence.',
      'Compare three synthetic tones in time and frequency.'
    ],
    [
      r('f', 'Fondamentale', 'Fundamental', 100, 500, 10, 220, 'Hz'),
      r('a', 'Amplitude harmonique', 'Harmonic amplitude', 0, 1, 0.05, 0.4)
    ],
    ['x(t)=sin(2πft)+a sin(4πft)+frac{a}{2}sin(6πft)'],
    [
      'Signal d’exercice synthétique et silencieux ; fréquence d’échantillonnage 4096 Hz. Aucun enregistrement ni lecture audio.',
      'Synthetic silent exercise signal; sampling rate 4096 Hz. No recording or audio playback.'
    ],
    s => {
      const fs = 4096,
        x = real(t => sin(s.f, t) + s.a * sin(2 * s.f, t) + (s.a / 2) * sin(3 * s.f, t), fs);
      return result(
        [
          ['f', s.f + ' Hz'],
          ['RMS', Math.sqrt(P(x)).toFixed(3)]
        ],
        time(tr('Fenêtre temporelle', 'Time detail'), x.slice(0, 200), fs),
        spec(x, fs, tr('Harmoniques', 'Harmonics'))
      );
    }
  );
  // 4 radar & radio.
  add(
    'chirp',
    'radio',
    '↗',
    ['Chirp linéaire', 'Linear chirp'],
    [
      'Observez fréquence instantanée et signal d’une modulation linéaire de fréquence.',
      'Observe instantaneous frequency and signal of a linear frequency sweep.'
    ],
    [r('f0', 'Début', 'Start', 5, 50, 5, 10, 'Hz'), r('f1', 'Fin', 'End', 60, 180, 5, 120, 'Hz')],
    ['f(t)=f_0+kt', 'x(t)=cos(2π(f_0t+frac{kt^2}{2}))'],
    [
      'Chirp d’une seconde, pente linéaire k=f1−f0. La phase est l’intégrale de la fréquence, pas 2πf(t)t.',
      'One-second linear chirp, slope k=f1−f0. Phase integrates frequency, rather than using 2πf(t)t.'
    ],
    s => {
      const k = s.f1 - s.f0,
        x = real(t => Math.cos(d.TAU * (s.f0 * t + (k * t * t) / 2)));
      return result(
        [['k', k + ' Hz/s']],
        time(tr('Chirp', 'Chirp'), x),
        chart(
          tr('Fréquence instantanée', 'Instantaneous frequency'),
          'f(t)',
          [
            line(
              [
                { x: 0, y: s.f0 },
                { x: 1, y: s.f1 }
              ],
              A
            )
          ],
          { xlabel: 't (s)', ylabel: 'Hz' }
        )
      );
    }
  );
  add(
    'fmcw',
    'radio',
    '⌁',
    ['Radar FMCW', 'FMCW radar'],
    [
      'Reliez distance, pente de chirp et fréquence de battement d’une cible immobile.',
      'Relate range, chirp slope and beat frequency of a stationary target.'
    ],
    [
      r('range', 'Distance', 'Range', 5, 150, 5, 50, 'm'),
      r('bw', 'Bande balayée', 'Bandwidth', 20, 200, 10, 100, 'MHz')
    ],
    ['S=frac{B}{T}', 'f_b=frac{2SR}{c}', 'R=frac{cf_b}{2S}', 'ΔR=frac{c}{2B}'],
    [
      'Radar monostatique idéal, une cible immobile, T=1 ms. Le battement est représenté en bande de base sur 1 ms. Pas de modèle de Doppler ni de détection multi-cible.',
      'Ideal monostatic radar, one stationary target, T=1 ms. Baseband beat shown over 1 ms. No Doppler or multi-target detection.'
    ],
    s => {
      const c = 299792458,
        T = 0.001,
        S = (s.bw * 1e6) / T,
        fb = (2 * S * s.range) / c,
        fs = 512000,
        x = real(t => cos(fb, t), fs, T);
      return result(
        [
          ['f_b', (fb / 1000).toFixed(2) + ' kHz'],
          ['ΔR', (c / (2 * s.bw * 1e6)).toFixed(2) + ' m']
        ],
        time(tr('Battement', 'Beat signal'), x, fs),
        spec(x, fs, tr('Spectre de battement', 'Beat spectrum'))
      );
    }
  );
  add(
    'beamforming',
    'radio',
    '⌇',
    ['Beamforming', 'Array beamforming'],
    [
      'Orientez le lobe d’un réseau linéaire uniforme à espacement λ/2.',
      'Steer the beam of a uniform linear array with λ/2 spacing.'
    ],
    [
      r('N', 'Antennes', 'Elements', 2, 16, 1, 8),
      r('theta', 'Direction', 'Steering angle', -60, 60, 1, 20, '°')
    ],
    ['AF(θ)=frac{1}{N} abs(sum{n=0}{N−1} e^{jπ n(sin θ−sin θ_0)})'],
    [
      'Facteur de réseau normalisé, éléments isotropes, espacement demi-longueur d’onde. Aucun modèle d’antenne réel ni propagation.',
      'Normalized array factor, isotropic elements, half-wavelength spacing. No actual antenna or propagation model.'
    ],
    s => {
      const ref = Math.sin((s.theta * Math.PI) / 180),
        p = Array.from({ length: 361 }, (_, i) => {
          const th = (((i - 180) / 2) * Math.PI) / 180,
            psi = Math.PI * (Math.sin(th) - ref);
          let re = 0,
            im = 0;
          for (let n = 0; n < s.N; n++) {
            re += Math.cos(n * psi);
            im += Math.sin(n * psi);
          }
          return { x: (i - 180) / 2, y: Math.hypot(re, im) / s.N };
        }),
        polar = p.map(q => ({
          x: q.y * Math.sin((q.x * Math.PI) / 180),
          y: q.y * Math.cos((q.x * Math.PI) / 180)
        }));
      return result(
        [
          ['N', s.N],
          ['θ₀', s.theta + '°']
        ],
        chart(tr('Facteur de réseau', 'Array factor'), 'AF', [line(p)], {
          xlim: [-90, 90],
          ylim: [0, 1.05],
          xlabel: 'θ (°)',
          ylabel: '|AF|'
        }),
        chart(tr('Diagramme polaire avant', 'Front polar pattern'), 'AF', [line(polar, A)], {
          xlim: [-1.1, 1.1],
          ylim: [-1.1, 1.1],
          xlabel: 'x',
          ylabel: 'y',
          equal: true
        })
      );
    }
  );
  add(
    'matched',
    'radio',
    '⊛',
    ['Filtrage adapté', 'Matched filtering'],
    [
      'Détectez une séquence connue retardée dans du bruit gaussien.',
      'Detect a known delayed sequence in Gaussian noise.'
    ],
    [r('delay', 'Retard', 'Delay', 5, 60, 1, 25), r('noise', 'Bruit', 'Noise', 0, 1, 0.05, 0.4)],
    ['y[k]=sum{n=0}{N−1} r[n+k]s[n]'],
    [
      'Corrélation linéaire avec une séquence BPSK connue. Le maximum peut devenir erroné si le bruit est élevé.',
      'Linear correlation with a known BPSK sequence. The maximum can become incorrect at high noise.'
    ],
    s => {
      const g = d.gaussian(942),
        seq = Array.from({ length: 16 }, (_, i) => ((i * i + 3 * i) % 7 < 3 ? 1 : -1)),
        x = Array.from(
          { length: 96 },
          (_, i) =>
            (i >= s.delay && i < s.delay + seq.length ? seq[i - s.delay] : 0) + s.noise * g()
        ),
        corr = m.correlate(x, seq),
        peak = corr.reduce((a, b) => (b.y > a.y ? b : a));
      return result(
        [
          [tr('Retard réel', 'True lag'), s.delay],
          [tr('Retard du pic', 'Peak lag'), peak.x]
        ],
        chart(tr('Signal reçu', 'Received signal'), 'r[n]', [stem(x, B)], {
          xlabel: 'n',
          ylabel: 'A'
        }),
        chart(
          tr('Sortie du filtre adapté', 'Matched-filter output'),
          'y[k]',
          [line(corr, A), line([peak], C, 'dots', { radius: 6 })],
          { xlabel: tr('retard', 'lag'), ylabel: 'R' }
        )
      );
    }
  );
  return a;
}
