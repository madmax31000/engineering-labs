// Communication-chain and radar experiments: BER, pulse shaping, equalization,
// carrier tracking, range-Doppler processing and CFAR detection.
// Every displayed value is computed from the inputs; random draws use fixed seeds
// so that results are reproducible and can be checked by scripts/science/comms.py.
import * as d from '../../core/dsp.js';
import { chart } from '../reference.js';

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
const result = (metrics, ...plots) => ({ metrics, plots });
const LIGHT = 299792458;

/** Uniform generator on (0, 1) (Mulberry32), deterministic for a seed. */
export function uniform(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296;
  };
}
/** Standard normal pairs by the Marsaglia polar method on `uniform` (no trigonometric calls). */
export function normal(seed) {
  const u = uniform(seed);
  // Numeric state only (no null sentinel) keeps the generator monomorphic and fast.
  let spare = 0,
    hasSpare = false;
  return () => {
    if (hasSpare) {
      hasSpare = false;
      return spare;
    }
    let a, b, q;
    do {
      a = 2 * u() - 1;
      b = 2 * u() - 1;
      q = a * a + b * b;
    } while (q >= 1 || q === 0);
    const f = Math.sqrt((-2 * Math.log(q)) / q);
    spare = b * f;
    hasSpare = true;
    return a * f;
  };
}
/** Complementary error function (Chebyshev fit, fractional error < 1.2e-7). */
export function erfc(x) {
  const z = Math.abs(x),
    t = 1 / (1 + 0.5 * z),
    y =
      t *
      Math.exp(
        -z * z -
          1.26551223 +
          t *
            (1.00002368 +
              t *
                (0.37409196 +
                  t *
                    (0.09678418 +
                      t *
                        (-0.18628806 +
                          t *
                            (0.27886807 +
                              t *
                                (-1.13520398 +
                                  t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))
      );
  return x >= 0 ? y : 2 - y;
}
export const qfunc = x => 0.5 * erfc(x / Math.SQRT2);

// ---------------------------------------------------------------- BER
const GRAY4 = [-3, -1, 3, 1]; // index = 2·b0 + b1 → level (00→−3, 01→−1, 10→+3, 11→+1)
/** Theoretical bit error probability with Gray mapping over AWGN. */
export function berTheory(mod, ebN0dB) {
  const g = 10 ** (ebN0dB / 10);
  if (mod === 'qam16') {
    const a = Math.sqrt((4 * g) / 5);
    return (3 * qfunc(a) + 2 * qfunc(3 * a) - qfunc(5 * a)) / 4;
  }
  return qfunc(Math.sqrt(2 * g));
}
/**
 * Monte Carlo bit errors: blocks of 1000 bits until 100 errors or `maxBits`.
 * BPSK: ±1 (Eb = 1). QPSK: (±1 ± j)/√2 (Es = 1, Eb = 1/2). 16-QAM: Gray 4-PAM
 * levels ±1, ±3 on I and Q (Es = 10, Eb = 2.5). Complex noise, variance N0/2 per axis.
 */
export function berSimulate(mod, ebN0dB, seed, maxBits = 50000) {
  const g = 10 ** (ebN0dB / 10),
    eb = mod === 'bpsk' ? 1 : mod === 'qpsk' ? 0.5 : 2.5,
    sigma = Math.sqrt(eb / g / 2),
    u = uniform(seed),
    n = normal(seed ^ 0x5bd1e995);
  let bits = 0,
    errors = 0;
  while (bits < maxBits && errors < 100) {
    for (let block = 0; block < 1000; ) {
      if (mod === 'bpsk') {
        const b = u() < 0.5 ? 0 : 1,
          y = 2 * b - 1 + sigma * n();
        errors += (y > 0 ? 1 : 0) !== b;
        block += 1;
      } else if (mod === 'qpsk') {
        for (let axis = 0; axis < 2; axis++) {
          const b = u() < 0.5 ? 0 : 1,
            y = (2 * b - 1) / Math.SQRT2 + sigma * n();
          errors += (y > 0 ? 1 : 0) !== b;
        }
        block += 2;
      } else {
        for (let axis = 0; axis < 2; axis++) {
          const b0 = u() < 0.5 ? 0 : 1,
            b1 = u() < 0.5 ? 0 : 1,
            y = GRAY4[2 * b0 + b1] + sigma * n();
          errors += ((y > 0 ? 1 : 0) !== b0) + ((Math.abs(y) < 2 ? 1 : 0) !== b1);
        }
        block += 4;
      }
    }
    bits += 1000;
  }
  return { bits, errors };
}
function constellationPoints(mod, ebN0dB, count, seed) {
  const g = 10 ** (ebN0dB / 10),
    u = uniform(seed),
    n = normal(seed + 1),
    // Display normalized to Es = 1.
    scale = mod === 'bpsk' ? 1 : mod === 'qpsk' ? 1 / Math.SQRT2 : 1 / Math.sqrt(10),
    es = 1,
    bitsPerSymbol = mod === 'bpsk' ? 1 : mod === 'qpsk' ? 2 : 4,
    sigma = Math.sqrt(es / bitsPerSymbol / g / 2),
    level = () =>
      mod === 'qam16' ? GRAY4[(u() < 0.5 ? 0 : 2) + (u() < 0.5 ? 0 : 1)] : u() < 0.5 ? -1 : 1;
  const ideal =
    mod === 'bpsk'
      ? [-1, 1].map(x => ({ x, y: 0 }))
      : mod === 'qpsk'
        ? [-1, 1].flatMap(x => [-1, 1].map(y => ({ x: x * scale, y: y * scale })))
        : GRAY4.flatMap(x => GRAY4.map(y => ({ x: x * scale, y: y * scale })));
  const received = Array.from({ length: count }, () => ({
    x: level() * scale + sigma * n(),
    y: (mod === 'bpsk' ? 0 : level() * scale) + sigma * n()
  }));
  return { ideal, received };
}

// ------------------------------------------------------- pulse shaping
/** Raised-cosine pulse, T = 1, value 1 at t = 0. */
export function raisedCosine(t, beta) {
  const x = 2 * beta * t;
  if (beta > 0 && Math.abs(1 - x * x) < 1e-9) return (Math.PI / 4) * sincN(1 / (2 * beta));
  return (sincN(t) * Math.cos(Math.PI * beta * t)) / (1 - x * x);
}
/** Root-raised-cosine pulse, T = 1, unit energy; p ∗ p = raised cosine. */
export function rootRaisedCosine(t, beta) {
  if (Math.abs(t) < 1e-12) return 1 - beta + (4 * beta) / Math.PI;
  if (beta > 0 && Math.abs(Math.abs(t) - 1 / (4 * beta)) < 1e-9)
    return (
      (beta / Math.SQRT2) *
      ((1 + 2 / Math.PI) * Math.sin(Math.PI / (4 * beta)) +
        (1 - 2 / Math.PI) * Math.cos(Math.PI / (4 * beta)))
    );
  const x = 4 * beta * t;
  return (
    (Math.sin(Math.PI * t * (1 - beta)) + x * Math.cos(Math.PI * t * (1 + beta))) /
    (Math.PI * t * (1 - x * x))
  );
}
const sincN = x => (Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
/** Raised-cosine spectrum (T = 1): flat to (1−β)/2, cosine roll-off to (1+β)/2. */
export function raisedCosineSpectrum(f, beta) {
  const a = Math.abs(f),
    lo = (1 - beta) / 2,
    hi = (1 + beta) / 2;
  if (a <= lo) return 1;
  if (a > hi) return 0;
  return 0.5 * (1 + Math.cos((Math.PI / beta) * (a - lo)));
}

// ------------------------------------------------------ linear algebra
/** Solve A x = b by Gaussian elimination with partial pivoting (small dense systems). */
export function solve(matrix, rhs) {
  const n = rhs.length,
    a = matrix.map((row, i) => [...row, rhs[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(a[i][c]) > Math.abs(a[p][c])) p = i;
    [a[c], a[p]] = [a[p], a[c]];
    for (let i = c + 1; i < n; i++) {
      const f = a[i][c] / a[c][c];
      for (let j = c; j <= n; j++) a[i][j] -= f * a[c][j];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = a[i][n];
    for (let j = i + 1; j < n; j++) s -= a[i][j] * x[j];
    x[i] = s / a[i][i];
  }
  return x;
}
/** Channel h = [ρ, 1, ρ/2] normalized to unit energy (pre- and post-cursor ISI). */
export const isiChannel = rho => {
  const h = [rho, 1, rho / 2],
    e = Math.sqrt(h.reduce((s, v) => s + v * v, 0));
  return h.map(v => v / e);
};
/**
 * Wiener (MMSE) equalizer of length L and delay D from the Toeplitz normal equations
 * R w = p, R[k] = Σ h[i]h[i+k] + σ²δ[k], p[k] = h[D−k] (unit-power symbols).
 * σ² = 0 gives the least-squares zero-forcing equalizer.
 */
export function wienerTaps(h, L, D, noiseVar) {
  const rh = k => {
    let s = 0;
    for (let i = 0; i + k < h.length; i++) s += h[i] * h[i + k];
    return s;
  };
  const R = Array.from({ length: L }, (_, i) =>
      Array.from({ length: L }, (_, j) => rh(Math.abs(i - j)) + (i === j ? noiseVar : 0))
    ),
    p = Array.from({ length: L }, (_, k) => (D - k >= 0 && D - k < h.length ? h[D - k] : 0));
  return solve(R, p);
}

// ---------------------------------------------------------------- PLL
/** Loop gains of a second-order PI loop for normalized noise bandwidth BnT and damping ζ. */
export function pllGains(bnT, zeta) {
  const theta = bnT / (zeta + 1 / (4 * zeta)),
    den = 1 + 2 * zeta * theta + theta * theta;
  return { kp: (4 * zeta * theta) / den, ki: (4 * theta * theta) / den };
}

// ----------------------------------------------------------- radar
const hannPeriodic = n =>
  Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((d.TAU * i) / n));
/** Range-Doppler power map (dB re peak) of FMCW chirps. Rows: Doppler (shifted), columns: range. */
export function rangeDopplerMap(s) {
  const fc = 77e9,
    lambda = LIGHT / fc,
    Tc = 50e-6,
    Ns = 128,
    Nc = Number(s.chirps),
    bandwidth = s.bw * 1e6,
    slope = bandwidth / Tc,
    fs = Ns / Tc,
    targets = [{ R: s.range, v: s.velocity, a: 1 }];
  if (s.targets === 'two') targets.push({ R: 20, v: -7, a: 0.5 });
  const sigma = Math.sqrt(10 ** (-s.snr / 10) / 2),
    g = d.gaussian(97),
    wr = hannPeriodic(Ns),
    wd = hannPeriodic(Nc),
    re = Array.from({ length: Nc }, () => new Float64Array(Ns)),
    im = Array.from({ length: Nc }, () => new Float64Array(Ns));
  for (let m = 0; m < Nc; m++)
    for (let n = 0; n < Ns; n++) {
      let x = 0,
        y = 0;
      for (const t of targets) {
        const R = t.R + t.v * m * Tc,
          phase = (d.TAU * 2 * slope * R * n) / (LIGHT * fs) + (4 * Math.PI * R) / lambda;
        x += t.a * Math.cos(phase);
        y += t.a * Math.sin(phase);
      }
      re[m][n] = (x + sigma * g()) * wr[n];
      im[m][n] = (y + sigma * g()) * wr[n];
    }
  for (let m = 0; m < Nc; m++) d.fftComplex(re[m], im[m]); // range FFT on each chirp
  const power = Array.from({ length: Nc }, () => new Float64Array(Ns));
  for (let k = 0; k < Ns; k++) {
    const cr = new Float64Array(Nc),
      ci = new Float64Array(Nc);
    for (let m = 0; m < Nc; m++) {
      cr[m] = re[m][k] * wd[m];
      ci[m] = im[m][k] * wd[m];
    }
    d.fftComplex(cr, ci); // Doppler FFT across chirps
    for (let l = 0; l < Nc; l++) power[(l + Nc / 2) % Nc][k] = cr[l] * cr[l] + ci[l] * ci[l];
  }
  let peak = 0,
    pk = 0,
    pl = 0;
  for (let l = 0; l < Nc; l++)
    for (let k = 0; k < Ns; k++)
      if (power[l][k] > peak) {
        peak = power[l][k];
        pk = k;
        pl = l;
      }
  const dR = LIGHT / (2 * bandwidth),
    dv = lambda / (2 * Nc * Tc);
  return { power, peak, pk, pl, dR, dv, Ns, Nc, lambda, Tc };
}

// ------------------------------------------------------------- CFAR
/** Cell-averaging CFAR threshold factor for N training cells: Pfa = (1 + α/N)^(−N). */
export const cfarAlpha = (N, pfa) => N * (pfa ** (-1 / N) - 1);
/** Thresholds T[i] = α·mean(training cells) for cells with a complete window, else NaN. */
export function cfarThreshold(x, N, G, alpha) {
  const half = N / 2,
    out = new Array(x.length).fill(NaN);
  const first = half + G,
    last = x.length - half - G - 1;
  if (first > last) return out;
  // Window sums for the first cell, then O(1) sliding updates (same sums up to rounding).
  let lead = 0,
    lag = 0;
  for (let k = 1; k <= half; k++) {
    lead += x[first - G - k];
    lag += x[first + G + k];
  }
  for (let i = first; ; i++) {
    out[i] = (alpha * (lead + lag)) / N;
    if (i === last) break;
    lead += x[i - G] - x[i - G - half];
    lag += x[i + G + half + 1] - x[i + G + 1];
  }
  return out;
}
const CFAR_TARGETS = [70, 76, 180];
const cellNoise = n => {
  const a = n(),
    b = n();
  return (a * a + b * b) / 2; // |complex Gaussian|², unit mean (exponential law)
};

export const commsModules = tr => [
  {
    id: 'ber',
    chapter: 'channel',
    icon: '⋰',
    name: ['TEB en fonction de Eb/N₀', 'BER versus Eb/N₀'],
    desc: [
      'Mesurez par simulation de Monte Carlo le taux d’erreur binaire de BPSK, QPSK et 16-QAM sur un canal à bruit blanc gaussien, et comparez-le à la théorie.',
      'Measure the bit error rate of BPSK, QPSK and 16-QAM over an additive white Gaussian noise channel by Monte Carlo simulation and compare it with theory.'
    ],
    fields: [
      ch(
        'mod',
        'Modulation',
        'Modulation scheme',
        [
          ['bpsk', 'BPSK', 'BPSK'],
          ['qpsk', 'QPSK (Gray)', 'QPSK (Gray)'],
          ['qam16', '16-QAM (Gray)', '16-QAM (Gray)']
        ],
        'bpsk'
      ),
      r('ebmax', 'Eb/N₀ maximal', 'Maximum Eb/N₀', 4, 12, 1, 10, 'dB'),
      r('eb', 'Eb/N₀ du point mesuré', 'Eb/N₀ of the measured point', 0, 12, 1, 6, 'dB')
    ],
    math: [
      'P_b=Q(sqrt{frac{2E_b}{N_0}}) text{(BPSK, QPSK Gray)|(BPSK, QPSK Gray)}',
      'P_b=frac{3Q(a)+2Q(3a)−Q(5a)}{4}, a=sqrt{frac{4E_b}{5N_0}} text{(16-QAM Gray)|(16-QAM Gray)}',
      'Q(x)=frac{1}{2} text{erfc|erfc}(frac{x}{sqrt{2}})',
      'P_b≈frac{k}{n}'
    ],
    theory: [
      'Canal AWGN complexe de variance N₀/2 par axe, synchronisation parfaite, détection à seuil sur chaque axe, codage de Gray. La formule 16-QAM est exacte pour le codage de Gray carré (et non l’approximation à fort Eb/N₀). Chaque point simulé utilise une graine fixe, des blocs de 1000 bits et s’arrête à 100 erreurs ou 50 000 bits : les points sans erreur ne sont pas tracés, et l’incertitude relative vaut environ 1/√k (10 % pour 100 erreurs) : au-delà de P_b ≈ 10⁻⁴, peu d’erreurs sont comptées et les points deviennent imprécis.',
      'Complex AWGN channel with variance N₀/2 per axis, perfect synchronization, per-axis threshold detection, Gray mapping. The 16-QAM expression is exact for square Gray mapping (not the high-Eb/N₀ approximation). Each simulated point uses a fixed seed, blocks of 1000 bits and stops at 100 errors or 50,000 bits: points without errors are not plotted, and the relative uncertainty is about 1/√k (10 % for 100 errors): beyond P_b ≈ 10⁻⁴ few errors are counted and points become imprecise.'
    ],
    refs: ['proakis2008', 'haykin2009'],
    stress: [
      { mod: 'qpsk' },
      { mod: 'qam16', ebmax: 12, eb: 10 },
      { mod: 'bpsk', ebmax: 4, eb: 0 }
    ],
    run: s => {
      const top = Math.max(1, Math.round(s.ebmax)),
        theory = Array.from({ length: top * 10 + 1 }, (_, i) => ({
          x: i / 10,
          y: Math.log10(berTheory(s.mod, i / 10))
        })),
        points = [],
        runs = {};
      for (let e = 0; e <= top; e++) {
        const run = (runs[e] = berSimulate(s.mod, e, 1000 + e));
        if (run.errors > 0)
          points.push({ x: e, y: Math.log10(run.errors / run.bits), n: run.bits, k: run.errors });
      }
      // Same seed per Eb/N0 value: the measured point equals the grid point when it is on the grid.
      const at = runs[s.eb] || berSimulate(s.mod, s.eb, 1000 + Math.round(s.eb)),
        pb = berTheory(s.mod, s.eb),
        { ideal, received } = constellationPoints(s.mod, s.eb, 600, 31);
      return result(
        [
          [tr('TEB simulé', 'Simulated BER'), (at.errors / at.bits).toExponential(4)],
          [tr('TEB théorique', 'Theoretical BER'), pb.toExponential(6)],
          [tr('Erreurs comptées', 'Counted errors'), at.errors],
          [tr('Bits simulés', 'Simulated bits'), at.bits],
          [
            tr('Écart relatif', 'Relative deviation'),
            ((100 * (at.errors / at.bits - pb)) / pb).toFixed(1) + ' %'
          ]
        ],
        chart(
          tr('TEB en fonction de Eb/N₀', 'BER versus Eb/N₀'),
          tr('théorie / simulation', 'theory / simulation'),
          [line(theory, B), line(points, A, 'dots', { radius: 4 })],
          {
            xlabel: 'Eb/N₀ (dB)',
            ylabel: tr('log₁₀ TEB', 'log₁₀ BER'),
            xlim: [0, top],
            ylim: [-6, 0]
          }
        ),
        chart(
          tr('Constellation reçue (Es = 1)', 'Received constellation (Es = 1)'),
          tr('reçu / idéal', 'received / ideal'),
          [
            line(received, C, 'dots', { alpha: 0.45, radius: 2 }),
            line(ideal, A, 'dots', { radius: 4 })
          ],
          { xlim: [-1.8, 1.8], ylim: [-1.8, 1.8], xlabel: 'I', ylabel: 'Q', scatter: true }
        )
      );
    }
  },
  {
    id: 'raisedcosine',
    chapter: 'channel',
    icon: '⌒',
    name: ['Cosinus surélevé', 'Raised cosine'],
    desc: [
      'Comparez les impulsions en cosinus surélevé et en racine de cosinus surélevé : interférence entre symboles, bande occupée et filtrage adapté.',
      'Compare raised-cosine and root-raised-cosine pulses: intersymbol interference, occupied bandwidth and matched filtering.'
    ],
    fields: [
      ch(
        'shape',
        'Impulsion',
        'Pulse',
        [
          ['rc', 'Cosinus surélevé', 'Raised cosine'],
          ['rrc', 'Racine de cosinus surélevé', 'Root raised cosine']
        ],
        'rrc'
      ),
      r('beta', 'Facteur de retombée β', 'Roll-off factor β', 0, 1, 0.05, 0.35)
    ],
    math: [
      'p_{RC}(t)=text{sinc|sinc}(frac{t}{T}) frac{cos(πβt/T)}{1−(2βt/T)^2}',
      'P_{RC}(f)=T text{pour|for} abs(f)≤frac{1−β}{2T}',
      'P_{RRC}(f)=sqrt{P_{RC}(f)}, (p_{RRC}∗p_{RRC})(t)=p_{RC}(t)',
      'B=frac{(1+β)R_s}{2}'
    ],
    theory: [
      'Le cosinus surélevé satisfait le critère de Nyquist : p(kT) = 0 pour k ≠ 0. En pratique on le partage entre émission et réception (racine de cosinus surélevé), de sorte que la cascade émetteur-récepteur soit sans interférence et que le récepteur soit adapté au bruit blanc. Impulsions tronquées à ±6 symboles, 16 échantillons par symbole, T = 1 (Rₛ = 1). La troncature laisse une faible interférence résiduelle et des lobes spectraux hors bande, mesurés ici.',
      'The raised cosine satisfies the Nyquist criterion: p(kT) = 0 for k ≠ 0. In practice it is split between transmitter and receiver (root raised cosine), so the transmit-receive cascade is free of interference and the receiver is matched to white noise. Pulses truncated to ±6 symbols, 16 samples per symbol, T = 1 (Rₛ = 1). Truncation leaves a small residual interference and out-of-band spectral lobes, measured here.'
    ],
    refs: ['proakis2008', 'haykin2009'],
    stress: [{ shape: 'rc' }, { shape: 'rc', beta: 0 }, { shape: 'rrc', beta: 1 }, { beta: 0.05 }],
    run: s => {
      const sps = 16,
        span = 6,
        dt = 1 / sps,
        beta = s.beta,
        pulse = s.shape === 'rc' ? raisedCosine : rootRaisedCosine,
        t = Array.from({ length: 2 * span * sps + 1 }, (_, i) => (i - span * sps) * dt),
        h = t.map(v => pulse(v, beta)),
        nfft = 2048,
        re = new Float64Array(nfft),
        im = new Float64Array(nfft);
      // Spectrum of the sampled pulse: centre sample at index 0 (circular shift), scaled by dt.
      h.forEach((v, i) => (re[(i - span * sps + nfft) % nfft] = v * dt));
      d.fftComplex(re, im);
      const spectrum = Array.from({ length: nfft / 2 + 1 }, (_, k) => ({
          x: (k * sps) / nfft,
          y: Math.hypot(re[k], im[k])
        })).filter(p => p.x <= 1.2),
        ideal = spectrum.map(p => ({
          x: p.x,
          y:
            s.shape === 'rc'
              ? raisedCosineSpectrum(p.x, beta)
              : Math.sqrt(raisedCosineSpectrum(p.x, beta))
        }));
      // Transmit-receive cascade p ∗ p (Riemann sum, dt).
      const cascade = d.convolve(h, h).map(v => v * dt),
        centre = 2 * span * sps,
        cascadeShown = cascade
          .map((v, i) => ({ x: (i - centre) * dt, y: v }))
          .filter(p => Math.abs(p.x) <= 6 + 1e-9),
        isi = (values, mid) => {
          let worst = 0;
          for (let k = 1; mid + k * sps < values.length; k++)
            worst = Math.max(
              worst,
              Math.abs(values[mid + k * sps]),
              Math.abs(values[mid - k * sps])
            );
          return worst / Math.abs(values[mid]);
        };
      let total = 0,
        outside = 0;
      for (let k = 0; k <= nfft / 2; k++) {
        const e = (re[k] ** 2 + im[k] ** 2) * (k === 0 || k === nfft / 2 ? 1 : 2),
          f = (k * sps) / nfft;
        total += e;
        if (f > (1 + beta) / 2 + 1e-12) outside += e;
      }
      return result(
        [
          [tr('ISI max de p(kT)', 'Max ISI of p(kT)'), isi(h, span * sps).toExponential(3)],
          [
            tr('ISI max après filtre adapté', 'Max ISI after matched filter'),
            isi(cascade, centre).toExponential(3)
          ],
          [
            tr('Bande occupée (théorie)', 'Occupied bandwidth (theory)'),
            ((1 + beta) / 2).toFixed(3) + ' Rₛ'
          ],
          [
            tr('Énergie hors bande', 'Out-of-band energy'),
            ((100 * outside) / total).toExponential(2) + ' %'
          ]
        ],
        chart(
          tr('Réponse impulsionnelle', 'Impulse response'),
          tr('p(t) / instants kT', 'p(t) / sampling instants kT'),
          [
            line(t.map((x, i) => ({ x, y: h[i] }))),
            line(
              t.map((x, i) => ({ x, y: h[i] })).filter((_, i) => (i - span * sps) % sps === 0),
              A,
              'stems'
            )
          ],
          { xlabel: 't/T', ylabel: 'p(t)', xlim: [-6, 6] }
        ),
        chart(
          tr('Module du spectre', 'Spectrum magnitude'),
          tr('FFT de p(t) / théorie', 'FFT of p(t) / theory'),
          [line(spectrum, C), line(ideal, A, 'line', { alpha: 0.7 })],
          { xlabel: 'f T', ylabel: '|P(f)|/T', xlim: [0, 1.2] }
        ),
        chart(
          tr('Cascade émission-réception p∗p', 'Transmit-receive cascade p∗p'),
          tr('p∗p / instants kT', 'p∗p / sampling instants kT'),
          [
            line(cascadeShown, B),
            line(
              cascadeShown.filter(p => Math.abs(p.x - Math.round(p.x)) < 1e-9),
              A,
              'stems'
            )
          ],
          { xlabel: 't/T', ylabel: '(p∗p)(t)', xlim: [-6, 6] }
        )
      );
    }
  },
  {
    id: 'equalization',
    chapter: 'channel',
    icon: '⫶',
    name: ['Égalisation de canal', 'Channel equalization'],
    desc: [
      'Compensez l’interférence entre symboles d’un canal à trois coefficients avec un égaliseur FIR à forçage à zéro, MMSE ou LMS.',
      'Compensate the intersymbol interference of a three-tap channel with a zero-forcing, MMSE or LMS FIR equalizer.'
    ],
    fields: [
      ch(
        'method',
        'Égaliseur',
        'Equalizer',
        [
          ['zf', 'Forçage à zéro (moindres carrés)', 'Zero forcing (least squares)'],
          ['mmse', 'MMSE (Wiener)', 'MMSE (Wiener)'],
          ['lms', 'LMS adaptatif', 'Adaptive LMS']
        ],
        'mmse'
      ),
      r('isi', 'Interférence ρ', 'Interference ρ', 0, 0.9, 0.05, 0.5),
      r('snr', 'Eₛ/N₀', 'Eₛ/N₀', 5, 35, 1, 18, 'dB'),
      r('taps', 'Coefficients L', 'Taps L', 3, 21, 2, 11)
    ],
    math: [
      'y[n]=sum{i=0}{2} h[i]s[n−i]+w[n], h∝[ρ, 1, ρ/2]',
      'R w=p, R[k]=sum{i}{} h[i]h[i+k]+σ^2δ[k], p[k]=h[D−k]',
      'w[n+1]=w[n]+μ e[n] y^*[n] text{(LMS)|(LMS)}',
      'J(w)=‖h∗w−δ_D‖^2+σ^2‖w‖^2'
    ],
    theory: [
      'Symboles QPSK indépendants de puissance unité, canal réel connu h ∝ [ρ, 1, ρ/2] normalisé en énergie, bruit blanc complexe de variance σ² = 10^(−Eₛ/N₀/10). Le forçage à zéro est la solution des moindres carrés de h∗w ≈ δ[n−D] (pas un inverse exact, impossible avec un FIR). Le MMSE résout les équations normales de Wiener. Le LMS (μ = 0,01) apprend sur 2000 symboles d’apprentissage connus, puis il est figé. Les EQM et TES sont mesurés sur 2000 symboles suivants ; J(w) est l’EQM théorique du filtre affiché. Retard D = (L−1)/2 + 1.',
      'Independent unit-power QPSK symbols, known real channel h ∝ [ρ, 1, ρ/2] normalized to unit energy, complex white noise of variance σ² = 10^(−Eₛ/N₀/10). Zero forcing is the least-squares solution of h∗w ≈ δ[n−D] (not an exact inverse, impossible with an FIR). MMSE solves the Wiener normal equations. LMS (μ = 0.01) learns on 2000 known training symbols, then is frozen. MSE and SER are measured on the next 2000 symbols; J(w) is the theoretical MSE of the displayed filter. Delay D = (L−1)/2 + 1.'
    ],
    refs: ['proakis2008', 'haykin2014'],
    stress: [
      { method: 'zf' },
      { method: 'lms' },
      { method: 'zf', snr: 35, isi: 0.9 },
      { method: 'mmse', isi: 0, taps: 3 },
      { method: 'lms', snr: 10, taps: 21 }
    ],
    run: s => {
      const h = isiChannel(s.isi),
        L = Math.round(s.taps),
        D = (L - 1) / 2 + 1,
        noiseVar = 10 ** (-s.snr / 10),
        sd = Math.sqrt(noiseVar / 2),
        total = 4000,
        train = 2000,
        u = uniform(11),
        n = normal(12),
        sym = Array.from({ length: total }, () => ({
          r: (u() < 0.5 ? -1 : 1) / Math.SQRT2,
          i: (u() < 0.5 ? -1 : 1) / Math.SQRT2
        })),
        y = sym.map((_, k) => {
          let a = sd * n(),
            b = sd * n();
          for (let j = 0; j < h.length; j++)
            if (k - j >= 0) {
              a += h[j] * sym[k - j].r;
              b += h[j] * sym[k - j].i;
            }
          return { r: a, i: b };
        });
      let w;
      if (s.method === 'lms') {
        const mu = 0.01,
          wr = new Array(L).fill(0),
          wi = new Array(L).fill(0);
        for (let k = L; k < train; k++) {
          let er = 0,
            ei = 0;
          for (let j = 0; j < L; j++) {
            const x = y[k - j];
            er += wr[j] * x.r - wi[j] * x.i;
            ei += wr[j] * x.i + wi[j] * x.r;
          }
          er = sym[k - D].r - er;
          ei = sym[k - D].i - ei;
          for (let j = 0; j < L; j++) {
            const x = y[k - j];
            // w ← w + μ e y*  (complex)
            wr[j] += mu * (er * x.r + ei * x.i);
            wi[j] += mu * (ei * x.r - er * x.i);
          }
        }
        // The channel is real, so the optimum taps are real; the imaginary part of the
        // adapted taps only carries gradient noise and is discarded when the filter is frozen.
        w = wr;
      } else w = wienerTaps(h, L, D, s.method === 'zf' ? 0 : noiseVar);
      const combined = d.convolve(h, w),
        J =
          combined.reduce((acc, v, k) => acc + (v - (k === D ? 1 : 0)) ** 2, 0) +
          noiseVar * w.reduce((acc, v) => acc + v * v, 0);
      let mseBefore = 0,
        mseAfter = 0,
        serBefore = 0,
        serAfter = 0,
        count = 0;
      const before = [],
        after = [],
        wrong = (z, t) => Math.sign(z.r) !== Math.sign(t.r) || Math.sign(z.i) !== Math.sign(t.i);
      for (let k = train; k < total; k++) {
        const t = sym[k - D],
          raw = { r: y[k - D + 1].r / h[1], i: y[k - D + 1].i / h[1] };
        let zr = 0,
          zi = 0;
        for (let j = 0; j < L; j++) {
          zr += w[j] * y[k - j].r;
          zi += w[j] * y[k - j].i;
        }
        const z = { r: zr, i: zi };
        mseBefore += (raw.r - t.r) ** 2 + (raw.i - t.i) ** 2;
        mseAfter += (z.r - t.r) ** 2 + (z.i - t.i) ** 2;
        serBefore += wrong(raw, t);
        serAfter += wrong(z, t);
        count++;
        if (before.length < 500) {
          before.push({ x: raw.r, y: raw.i });
          after.push({ x: z.r, y: z.i });
        }
      }
      return result(
        [
          [tr('EQM sans égaliseur', 'MSE without equalizer'), (mseBefore / count).toExponential(4)],
          [tr('EQM après égaliseur', 'MSE after equalizer'), (mseAfter / count).toExponential(4)],
          [tr('EQM théorique J(w)', 'Theoretical MSE J(w)'), J.toExponential(4)],
          [tr('TES sans égaliseur', 'SER without equalizer'), (serBefore / count).toExponential(3)],
          [tr('TES après égaliseur', 'SER after equalizer'), (serAfter / count).toExponential(3)],
          [tr('Retard D', 'Delay D'), D]
        ],
        chart(
          tr(
            'Constellation avant / après égalisation',
            'Constellation before / after equalization'
          ),
          tr('avant / après', 'before / after'),
          [
            line(before, B, 'dots', { alpha: 0.35, radius: 2 }),
            line(after, A, 'dots', { alpha: 0.6, radius: 2 })
          ],
          { xlim: [-2, 2], ylim: [-2, 2], xlabel: 'I', ylabel: 'Q', scatter: true }
        ),
        chart(
          tr('Égaliseur et réponse combinée', 'Equalizer and combined response'),
          'w[k] / (h∗w)[k]',
          [
            line(
              w.map((v, k) => ({ x: k, y: v })),
              C,
              'stems'
            ),
            line(
              combined.map((v, k) => ({ x: k, y: v })),
              A,
              'stems'
            )
          ],
          { xlabel: 'k', ylabel: tr('valeur des coefficients', 'tap value') }
        )
      );
    }
  },
  {
    id: 'pll',
    chapter: 'channel',
    icon: '⟲',
    name: ['Boucle à verrouillage de phase', 'Phase-locked loop'],
    desc: [
      'Suivez un saut de phase puis un décalage de fréquence avec une boucle numérique du second ordre à correcteur proportionnel-intégral.',
      'Track a phase step and then a frequency offset with a second-order digital loop using a proportional-integral loop filter.'
    ],
    fields: [
      r('bn', 'Bande de bruit Bₙ·T', 'Noise bandwidth Bₙ·T', 0.005, 0.1, 0.005, 0.02),
      r('zeta', 'Amortissement ζ', 'Damping ζ', 0.3, 2, 0.1, 0.7),
      r('step', 'Saut de phase', 'Phase step', 0, 90, 5, 45, '°'),
      r(
        'df',
        'Décalage de fréquence',
        'Frequency offset',
        0,
        0.01,
        0.0005,
        0.002,
        tr('cycle/éch.', 'cycle/sample')
      ),
      ch(
        'detector',
        'Détecteur de phase',
        'Phase detector',
        [
          ['sine', 'Sinusoïdal sin(θ−θ̂)', 'Sinusoidal sin(θ−θ̂)'],
          ['linear', 'Linéaire θ−θ̂', 'Linear θ−θ̂']
        ],
        'sine'
      )
    ],
    math: [
      'e[n]=sin(θ[n]−θ̂[n])',
      'θ̂[n+1]=θ̂[n]+K_p e[n]+K_i sum{m=0}{n} e[m]',
      'frac{E(z)}{Θ(z)}=frac{(z−1)^2}{z^2+(K_p+K_i−2)z+1−K_p}',
      'θ_n=frac{B_nT}{ζ+1/(4ζ)}, K_p=frac{4ζθ_n}{1+2ζθ_n+θ_n^2}, K_i=frac{4θ_n^2}{1+2ζθ_n+θ_n^2}'
    ],
    theory: [
      'Gain du détecteur et de l’oscillateur numérique unitaires. Saut de phase à n = 50, rampe de fréquence à partir de n = 300. La boucle de type 2 (deux intégrateurs) annule l’erreur statique pour un saut de phase et pour un décalage de fréquence (théorème de la valeur finale) ; une rampe de fréquence laisserait une erreur constante. Les gains sont ceux de la boucle analogique équivalente pour Bₙ·T ≪ 1 ; le détecteur sinusoïdal est non linéaire et peut glisser de cycle pour de grands sauts ou une bande trop étroite.',
      'Unit detector and numerically controlled oscillator gains. Phase step at n = 50, frequency ramp from n = 300. The type-2 loop (two integrators) cancels the steady-state error for a phase step and a frequency offset (final value theorem); a frequency ramp would leave a constant error. Gains follow the equivalent analog loop for Bₙ·T ≪ 1; the sinusoidal detector is nonlinear and may slip cycles for large steps or a too narrow bandwidth.'
    ],
    refs: ['proakis2008', 'haykin2009'],
    stress: [
      { detector: 'linear' },
      { detector: 'linear', bn: 0.1, zeta: 0.3, step: 90, df: 0.01 },
      { detector: 'sine', step: 5, df: 0 },
      { detector: 'sine', bn: 0.005, zeta: 2, step: 0, df: 0.0005 }
    ],
    run: s => {
      const N = 600,
        { kp, ki } = pllGains(s.bn, s.zeta),
        rad = Math.PI / 180,
        theta = Array.from(
          { length: N },
          (_, n) => (n >= 50 ? s.step * rad : 0) + (n >= 300 ? d.TAU * s.df * (n - 300) : 0)
        ),
        estimate = new Array(N).fill(0),
        error = new Array(N).fill(0);
      let integral = 0;
      for (let n = 0; n < N; n++) {
        const diff = theta[n] - estimate[n],
          e = s.detector === 'linear' ? diff : Math.sin(diff);
        error[n] = diff;
        integral += ki * e;
        if (n + 1 < N) estimate[n + 1] = estimate[n] + kp * e + integral;
      }
      const deg = v => v / rad,
        tail = error.slice(N - 50).reduce((a, v) => a + Math.abs(v), 0) / 50;
      // Samples after the step until |e| stays below 2° (up to the frequency ramp at n = 300).
      let last = 49;
      for (let n = 50; n < 300; n++) if (Math.abs(deg(error[n])) > 2) last = n;
      const settle = last === 299 ? tr('non établi', 'not settled') : String(last + 1 - 50);
      return result(
        [
          [tr('Erreur finale |e|', 'Final error |e|'), deg(tail).toExponential(3) + '°'],
          [
            tr('Dépassement après le saut', 'Overshoot after the step'),
            (s.step > 0
              ? (100 * Math.max(0, -Math.min(...error.slice(50, 300)))) / (s.step * rad)
              : 0
            ).toFixed(3) + ' %'
          ],
          [
            tr('Temps d’établissement (2°)', 'Settling time (2°)'),
            settle + (last === 299 ? '' : ' ' + tr('éch.', 'samples'))
          ],
          ['K_p', kp.toPrecision(10)],
          ['K_i', ki.toPrecision(10)]
        ],
        chart(
          tr('Erreur de phase θ − θ̂', 'Phase error θ − θ̂'),
          'e[n]',
          [line(error.map((v, n) => ({ x: n, y: deg(v) })))],
          { xlabel: 'n', ylabel: tr('degrés', 'degrees'), xlim: [0, N - 1] }
        ),
        chart(
          tr('Phase d’entrée et phase de l’oscillateur', 'Input phase and oscillator phase'),
          'θ / θ̂',
          [
            line(
              theta.map((v, n) => ({ x: n, y: deg(v) })),
              B
            ),
            line(
              estimate.map((v, n) => ({ x: n, y: deg(v) })),
              A
            )
          ],
          { xlabel: 'n', ylabel: tr('degrés', 'degrees'), xlim: [0, N - 1] }
        )
      );
    }
  },
  {
    id: 'rangedoppler',
    chapter: 'radio',
    icon: '▦',
    name: ['Carte distance-Doppler', 'Range-Doppler map'],
    desc: [
      'Estimez la distance et la vitesse de cibles mobiles avec un radar FMCW à 77 GHz et une transformée de Fourier bidimensionnelle sur une rafale de rampes.',
      'Estimate the range and velocity of moving targets with a 77 GHz FMCW radar and a two-dimensional Fourier transform over a burst of chirps.'
    ],
    fields: [
      r('range', 'Distance cible 1', 'Target 1 range', 2, 30, 0.5, 12, 'm'),
      r('velocity', 'Vitesse radiale cible 1', 'Target 1 radial velocity', -15, 15, 0.5, 5, 'm/s'),
      r('bw', 'Bande balayée B', 'Swept bandwidth B', 150, 600, 50, 300, 'MHz'),
      ch(
        'chirps',
        'Rampes par rafale',
        'Chirps per burst',
        [
          ['32', '32', '32'],
          ['64', '64', '64'],
          ['128', '128', '128']
        ],
        '64'
      ),
      ch(
        'targets',
        'Scène',
        'Scene',
        [
          ['one', 'Une cible', 'One target'],
          ['two', 'Deux cibles (20 m, −7 m/s, −6 dB)', 'Two targets (20 m, −7 m/s, −6 dB)']
        ],
        'two'
      ),
      r('snr', 'RSB par échantillon', 'Per-sample SNR', -10, 20, 1, 0, 'dB')
    ],
    math: [
      'x[m,n]=sum{i}{} a_i e^{j(2π frac{2SR_{i,m}}{c} frac{n}{f_s}+frac{4πR_{i,m}}{λ})}, R_{i,m}=R_i+v_i m T_c',
      'ΔR=frac{c}{2B}, Δv=frac{λ}{2N_cT_c}, v_{max}=frac{λ}{4T_c}',
      'P[l,k]=abs(X[l,k])^2, X=text{FFT 2D|2-D FFT}(w_m w_n x[m,n])'
    ],
    theory: [
      'Radar monostatique, fc = 77 GHz, rampes de Tc = 50 µs, 128 échantillons complexes par rampe, cibles ponctuelles non fluctuantes, bruit blanc complexe. Le couplage distance-Doppler intra-rampe est négligé. v > 0 : la cible s’éloigne. Fenêtres de Hann sur les deux dimensions ; l’estimation retient le maximum de la carte (au bin près, sans interpolation). La vitesse est ambiguë au-delà de ±λ/(4Tc).',
      'Monostatic radar, fc = 77 GHz, Tc = 50 µs chirps, 128 complex samples per chirp, non-fluctuating point targets, complex white noise. Intra-chirp range-Doppler coupling is neglected. v > 0: the target moves away. Hann windows on both dimensions; the estimate keeps the maximum of the map (to the nearest bin, no interpolation). Velocity is ambiguous beyond ±λ/(4Tc).'
    ],
    refs: ['richards2014'],
    stress: [
      { chirps: '32', targets: 'one' },
      { chirps: '128', bw: 600, range: 29.5, velocity: -15, snr: -10 },
      { targets: 'one', range: 2, velocity: 0, bw: 150, snr: 20 }
    ],
    run: s => {
      const map = rangeDopplerMap(s),
        { power, peak, pk, pl, dR, dv, Ns, Nc, lambda, Tc } = map,
        heat = [];
      for (let l = 0; l < Nc; l++)
        for (let k = 0; k < Ns; k++)
          heat.push({
            x: k * dR,
            y: (l - Nc / 2) * dv,
            z: Math.max(-60, 10 * Math.log10(power[l][k] / peak + 1e-30))
          });
      const R = pk * dR,
        v = (pl - Nc / 2) * dv;
      return result(
        [
          [tr('Distance estimée', 'Estimated range'), R.toFixed(3) + ' m'],
          [tr('Vitesse estimée', 'Estimated velocity'), v.toFixed(3) + ' m/s'],
          ['ΔR', dR.toFixed(4) + ' m'],
          ['Δv', dv.toFixed(4) + ' m/s'],
          [
            tr('Vitesse max non ambiguë', 'Max unambiguous velocity'),
            (lambda / (4 * Tc)).toFixed(3) + ' m/s'
          ]
        ],
        chart(
          tr('Carte distance-Doppler', 'Range-Doppler map'),
          '−60 … 0 dB',
          [{ data: heat, mode: 'heatmap', dx: dR, dy: dv, zmin: -60, zmax: 0 }],
          {
            xlabel: tr('distance (m)', 'range (m)'),
            ylabel: tr('vitesse (m/s)', 'velocity (m/s)'),
            xlim: [0, Ns * dR],
            ylim: [(-Nc / 2) * dv, (Nc / 2 - 1) * dv]
          }
        ),
        chart(
          tr('Profil en distance au bin Doppler du pic', 'Range profile at the peak Doppler bin'),
          tr('puissance relative', 'relative power'),
          [
            line(
              Array.from(power[pl], (p, k) => ({
                x: k * dR,
                y: 10 * Math.log10(p / peak + 1e-30)
              })),
              A
            )
          ],
          { xlabel: tr('distance (m)', 'range (m)'), ylabel: 'dB', ylim: [-60, 0] }
        )
      );
    }
  },
  {
    id: 'cfar',
    chapter: 'detection',
    icon: '⊼',
    name: ['Détection CA-CFAR', 'CA-CFAR detection'],
    desc: [
      'Détectez des cibles dans un profil radar bruité avec un seuil adaptatif à taux de fausse alarme constant, et mesurez Pfa et Pd par simulation.',
      'Detect targets in a noisy radar profile with an adaptive constant-false-alarm-rate threshold, and measure Pfa and Pd by simulation.'
    ],
    fields: [
      r('train', 'Cellules d’apprentissage N', 'Training cells N', 4, 32, 2, 16),
      r('guard', 'Cellules de garde G (par côté)', 'Guard cells G (per side)', 0, 4, 1, 2),
      r('pfa', 'log₁₀ Pfa visée', 'Target log₁₀ Pfa', -6, -2, 1, -4),
      r('snr', 'RSB des cibles', 'Target SNR', 0, 25, 1, 15, 'dB'),
      ch(
        'model',
        'Modèle de cible',
        'Target model',
        [
          ['steady', 'Non fluctuante', 'Non-fluctuating'],
          ['swerling1', 'Swerling 1', 'Swerling 1']
        ],
        'steady'
      )
    ],
    math: [
      'T_i=frac{α}{N} sum{k∈text{apprentissage|training}}{} x_k',
      'α=N(P_{fa}^{−1/N}−1) ⇔ P_{fa}=(1+frac{α}{N})^{−N}',
      'P_d=(1+frac{α}{N(1+text{RSB|SNR})})^{−N} text{(Swerling 1)|(Swerling 1)}'
    ],
    theory: [
      'Détecteur quadratique : bruit complexe gaussien de puissance unité, donc x suit une loi exponentielle. Le seuil est α fois la moyenne de N cellules d’apprentissage, de part et d’autre de 2G cellules de garde ; la Pfa obtenue ne dépend pas de la puissance du bruit. Les cellules sans fenêtre complète ne sont pas testées. Cibles ponctuelles en 70, 76 et 180 : deux cibles proches s’auto-masquent quand l’une tombe dans les cellules d’apprentissage de l’autre. Pfa mesurée sur 200 profils de bruit seul, Pd sur 3000 essais.',
      'Square-law detector: unit-power complex Gaussian noise, so x is exponentially distributed. The threshold is α times the mean of N training cells on both sides of 2G guard cells; the resulting Pfa does not depend on the noise power. Cells without a complete window are not tested. Point targets at 70, 76 and 180: two close targets mask each other when one falls in the training cells of the other. Pfa measured on 200 noise-only profiles, Pd on 3000 trials.'
    ],
    refs: ['richards2014', 'kay1998'],
    stress: [
      { model: 'swerling1' },
      { model: 'swerling1', train: 4, guard: 0, pfa: -2, snr: 10 },
      { model: 'steady', train: 32, guard: 4, pfa: -6, snr: 20 },
      { pfa: -3, snr: 8 }
    ],
    run: s => {
      const N = Math.round(s.train),
        G = Math.round(s.guard),
        pfa = 10 ** s.pfa,
        P = 10 ** (s.snr / 10),
        alpha = cfarAlpha(N, pfa),
        cells = 256,
        n = normal(5),
        x = Array.from({ length: cells }, () => cellNoise(n)),
        amplitude = () => {
          if (s.model === 'steady')
            return { r: Math.sqrt(P) * Math.cos(0.7), i: Math.sqrt(P) * Math.sin(0.7) };
          const a = n(),
            b = n();
          return { r: Math.sqrt(P / 2) * a, i: Math.sqrt(P / 2) * b };
        };
      for (const c of CFAR_TARGETS) {
        const a = amplitude(),
          w1 = n() / Math.SQRT2,
          w2 = n() / Math.SQRT2;
        x[c] = (a.r + w1) ** 2 + (a.i + w2) ** 2;
      }
      const threshold = cfarThreshold(x, N, G, alpha),
        hits = x.map((v, i) => ({ i, v })).filter(p => p.v > threshold[p.i]),
        falseShown = hits.filter(p => !CFAR_TARGETS.includes(p.i)).length;
      // Monte Carlo false-alarm rate on noise-only profiles.
      const mc = normal(77);
      let alarms = 0,
        tests = 0;
      for (let trial = 0; trial < 200; trial++) {
        const y = Array.from({ length: cells }, () => cellNoise(mc)),
          t = cfarThreshold(y, N, G, alpha);
        for (let i = 0; i < cells; i++)
          if (!Number.isNaN(t[i])) {
            tests++;
            alarms += y[i] > t[i];
          }
      }
      // Monte Carlo detection probability: test cell with target plus N training cells.
      const pd = normal(78);
      let detected = 0;
      const trials = 3000;
      for (let trial = 0; trial < trials; trial++) {
        let sum = 0;
        for (let k = 0; k < N; k++) sum += cellNoise(pd);
        let a;
        if (s.model === 'steady')
          a = { r: Math.sqrt(P) * Math.cos(0.7), i: Math.sqrt(P) * Math.sin(0.7) };
        else {
          const u1 = pd(),
            u2 = pd();
          a = { r: Math.sqrt(P / 2) * u1, i: Math.sqrt(P / 2) * u2 };
        }
        const w1 = pd() / Math.SQRT2,
          w2 = pd() / Math.SQRT2,
          v = (a.r + w1) ** 2 + (a.i + w2) ** 2;
        detected += v > (alpha * sum) / N;
      }
      const metrics = [
        ['α', alpha.toPrecision(10)],
        [
          tr('Fausses alarmes (bruit seul)', 'False alarms (noise only)'),
          alarms + ' / ' + tests + ' = ' + (alarms / tests).toExponential(2)
        ],
        [
          tr('Détections (Monte Carlo)', 'Detections (Monte Carlo)'),
          detected + ' / ' + trials + ' = ' + (detected / trials).toFixed(4)
        ],
        [tr('Détections dans le profil', 'Detections in the profile'), hits.length - falseShown],
        [tr('Fausses alarmes dans le profil', 'False alarms in the profile'), falseShown]
      ];
      if (s.model === 'swerling1')
        metrics.push([
          tr('Pd théorique', 'Theoretical Pd'),
          ((1 + alpha / (N * (1 + P))) ** -N).toFixed(4)
        ]);
      const dB = v => 10 * Math.log10(v);
      return result(
        metrics,
        chart(
          tr('Profil en distance et seuil CA-CFAR', 'Range profile and CA-CFAR threshold'),
          hits.length
            ? tr('profil / seuil / détections', 'profile / threshold / detections')
            : tr('profil / seuil (aucune détection)', 'profile / threshold (no detection)'),
          [
            line(
              x.map((v, i) => ({ x: i, y: dB(v) })),
              B
            ),
            line(
              threshold.map((v, i) => ({ x: i, y: dB(v) })).filter(p => Number.isFinite(p.y)),
              A
            ),
            // The detections series is omitted when empty (a plotted series needs points).
            ...(hits.length
              ? [
                  line(
                    hits.map(p => ({ x: p.i, y: dB(p.v) })),
                    C,
                    'dots',
                    { radius: 4 }
                  )
                ]
              : [])
          ],
          { xlabel: tr('cellule de distance', 'range cell'), ylabel: 'dB', ylim: [-30, 40] }
        )
      );
    }
  }
];
