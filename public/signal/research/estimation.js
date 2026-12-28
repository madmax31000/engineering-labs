// Estimation and filter-design experiments: RLS vs LMS identification, bilinear
// Butterworth design, polyphase resampling, LPC (Levinson–Durbin), Goertzel DTMF
// detection and Neyman–Pearson ROC. Every result is computed from the inputs;
// `inputs` exposes the raw signals so scripts/science/estimation.py can recompute
// them independently with NumPy/SciPy.
import * as d from '../../core/dsp.js';
import { xy } from '../../core/plot.js';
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
const db = v => 10 * Math.log10(Math.max(v, 1e-30));
const dot = (u, v) => u.reduce((s, x, i) => s + x * v[i], 0);
const mean = x => x.reduce((s, v) => s + v, 0) / x.length;

/** Complementary error function, |relative error| < 1e-11 (series below 2.5, continued fraction above). */
export function erfc(x) {
  if (x < 0) return 2 - erfc(-x);
  if (x < 2.5) {
    const x2 = x * x;
    let t = x,
      sum = x;
    for (let n = 1; n < 200; n++) {
      t *= -x2 / n;
      const add = t / (2 * n + 1);
      sum += add;
      if (Math.abs(add) < 1e-17 * Math.abs(sum)) break;
    }
    return 1 - (2 / Math.sqrt(Math.PI)) * sum;
  }
  let f = 0;
  for (let k = 120; k >= 1; k--) f = k / 2 / (x + f);
  return Math.exp(-x * x) / Math.sqrt(Math.PI) / (x + f);
}
/** Gaussian tail Q(x) = P(N(0,1) > x). */
export const Q = x => 0.5 * erfc(x / Math.SQRT2);
const phi = x => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
/** Inverse of Q: Acklam's rational approximation refined by two Newton steps. */
export function Qinv(p) {
  if (p <= 0) return Infinity;
  if (p >= 1) return -Infinity;
  const a = [
      -39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269,
      -30.66479806614716, 2.506628277459239
    ],
    b = [
      -54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972,
      -13.28068155288572
    ],
    c = [
      -0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734,
      4.374664141464968, 2.938163982698783
    ],
    e = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const u = 1 - p; // Φ(x) = u
  let x;
  if (u < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(u));
    x =
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((e[0] * q + e[1]) * q + e[2]) * q + e[3]) * q + 1);
  } else if (u <= 1 - 0.02425) {
    const q = u - 0.5,
      t = q * q;
    x =
      ((((((a[0] * t + a[1]) * t + a[2]) * t + a[3]) * t + a[4]) * t + a[5]) * q) /
      (((((b[0] * t + b[1]) * t + b[2]) * t + b[3]) * t + b[4]) * t + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - u));
    x =
      -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((e[0] * q + e[1]) * q + e[2]) * q + e[3]) * q + 1);
  }
  for (let i = 0; i < 2; i++) x += (Q(x) - p) / phi(x);
  return x;
}

/** Eigenvalues of a small symmetric matrix (cyclic Jacobi rotations). */
function eigSym(M) {
  const n = M.length,
    a = M.map(row => row.slice());
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] ** 2;
    if (off < 1e-30) break;
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-300) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]),
          t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1)),
          c = 1 / Math.sqrt(t * t + 1),
          s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k][p],
            akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p][k],
            aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
      }
  }
  return a.map((row, i) => row[i]);
}

// Complex helpers for the filter-design experiment.
const cx = (re, im = 0) => ({ re, im }),
  cadd = (a, b) => cx(a.re + b.re, a.im + b.im),
  csub = (a, b) => cx(a.re - b.re, a.im - b.im),
  cmul = (a, b) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re),
  cdiv = (a, b) => {
    const m = b.re * b.re + b.im * b.im;
    return cx((a.re * b.re + a.im * b.im) / m, (a.im * b.re - a.re * b.im) / m);
  },
  cabs = a => Math.hypot(a.re, a.im);
/** Coefficients of prod (1 - r z^-1), real parts (roots come in conjugate pairs). */
function poly(roots) {
  let c = [cx(1)];
  for (const z of roots) {
    const next = c.map(v => cx(v.re, v.im)).concat([cx(0)]);
    for (let i = 1; i < next.length; i++) next[i] = csub(next[i], cmul(z, c[i - 1]));
    c = next;
  }
  return c.map(v => v.re);
}

/** Butterworth design: analog prototype (|p| = Ωc) then bilinear transform z = (2fs+s)/(2fs−s). */
export function butterBilinear(order, fc, fs, type, prewarp) {
  const Wc = prewarp ? 2 * fs * Math.tan((Math.PI * fc) / fs) : 2 * Math.PI * fc,
    k2 = 2 * fs,
    analog = [];
  for (let m = -order + 1; m < order; m += 2) {
    const ang = (Math.PI * m) / (2 * order);
    analog.push(cx(-Wc * Math.cos(ang), -Wc * Math.sin(ang)));
  }
  // Low-pass and high-pass Butterworth prototypes share the same pole set (Ωc²/p = conj p).
  const poles = analog.map(p => cdiv(cadd(cx(k2), p), csub(cx(k2), p))),
    zero = type === 'highpass' ? 1 : -1,
    zeros = poles.map(() => cx(zero)),
    at = cx(type === 'highpass' ? -1 : 1);
  // Unit gain at DC (low-pass) or Nyquist (high-pass): prod(at − z) k / prod(at − p) = 1.
  let num = cx(1),
    den = cx(1);
  for (const z of zeros) num = cmul(num, csub(at, z));
  for (const p of poles) den = cmul(den, csub(at, p));
  const gain = cdiv(den, num).re,
    b = poly(zeros).map(v => v * gain),
    a = poly(poles);
  const response = f => {
    const e = cx(Math.cos((2 * Math.PI * f) / fs), Math.sin((2 * Math.PI * f) / fs));
    let h = cx(gain);
    for (const z of zeros) h = cmul(h, csub(e, z));
    for (const p of poles) h = cdiv(h, csub(e, p));
    return cabs(h);
  };
  return { b, a, poles, zeros, gain, response, Wc };
}

/** Windowed-sinc low-pass FIR, unit DC gain (same convention as scipy.signal.firwin, scale=True). */
export function windowedSinc(N, fc, window) {
  const c = (N - 1) / 2,
    h = Array.from({ length: N }, (_, n) => {
      const t = n - c,
        ideal = t === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * t) / (Math.PI * t),
        u = (2 * Math.PI * n) / (N - 1),
        w =
          window === 'blackman'
            ? 0.42 - 0.5 * Math.cos(u) + 0.08 * Math.cos(2 * u)
            : 0.54 - 0.46 * Math.cos(u);
      return ideal * w;
    }),
    sum = h.reduce((s, v) => s + v, 0);
  return h.map(v => v / sum);
}

/** Rational resampler L/M in polyphase form; counts the multiplications actually performed. */
export function polyphaseResample(x, h, L, M) {
  const N = h.length,
    ny = Math.floor(((x.length - 1) * L + N - 1) / M) + 1,
    y = new Array(ny).fill(0);
  let mults = 0;
  for (let m = 0; m < ny; m++) {
    const j = m * M;
    let acc = 0;
    // Only the taps k ≡ j (mod L) meet a non-zero sample of the upsampled signal.
    for (let k = j % L; k < N; k += L) {
      const i = (j - k) / L;
      if (i < 0) break;
      if (i >= x.length) continue;
      acc += h[k] * x[i];
      mults++;
    }
    y[m] = acc;
  }
  return { y, mults };
}

/** Levinson–Durbin recursion on r[0..p]: A(z) = 1 + Σ a_k z^-k, reflection coefficients, error power. */
export function levinson(rr, p) {
  let a = [1],
    E = rr[0];
  const k = [];
  for (let m = 1; m <= p; m++) {
    let acc = rr[m];
    for (let j = 1; j < m; j++) acc += a[j] * rr[m - j];
    const km = -acc / E,
      next = a.concat([0]);
    for (let j = 1; j < m; j++) next[j] = a[j] + km * a[m - j];
    next[m] = km;
    a = next;
    k.push(km);
    E *= 1 - km * km;
  }
  return { a, k, E };
}

/** Goertzel power |X[k]|² of bin k for a block x of length N. */
export function goertzel(x, k) {
  const N = x.length,
    coeff = 2 * Math.cos((2 * Math.PI * k) / N);
  let s1 = 0,
    s2 = 0;
  for (const v of x) {
    const s = v + coeff * s1 - s2;
    s2 = s1;
    s1 = s;
  }
  return s1 * s1 + s2 * s2 - coeff * s1 * s2;
}

export function estimationModules(tr) {
  const add = (m, refs, stress) => ({ ...m, refs, stress });
  return [
    // 1 — RLS vs LMS system identification.
    add(
      {
        id: 'rls',
        chapter: 'filters',
        icon: '⟲',
        name: ['RLS et LMS', 'RLS vs LMS'],
        desc: [
          'Identifiez un filtre FIR inconnu à 4 coefficients et comparez la vitesse de convergence des algorithmes RLS et LMS.',
          'Identify an unknown 4-tap FIR filter and compare the convergence speed of the RLS and LMS algorithms.'
        ],
        fields: [
          ch(
            'input',
            'Entrée',
            'Input',
            [
              ['colored', 'Colorée (AR(1), ρ = 0,9)', 'Coloured (AR(1), ρ = 0.9)'],
              ['white', 'Blanche', 'White']
            ],
            'colored'
          ),
          r('lambda', 'Facteur d’oubli λ', 'Forgetting factor λ', 0.95, 1, 0.005, 0.99),
          r('delta', 'Initialisation δ', 'Initialization δ', 0.001, 1, 0.001, 0.01),
          r('mu', 'Pas LMS μ', 'LMS step μ', 0.002, 0.1, 0.002, 0.02),
          r('snr', 'RSB en sortie', 'Output SNR', 0, 40, 1, 30, 'dB')
        ],
        math: [
          'k[n]=frac{P[n−1]u[n]}{λ+u^T[n]P[n−1]u[n]}',
          'w[n]=w[n−1]+k[n](d[n]−w^T[n−1]u[n])',
          'P[n]=λ^{−1}(P[n−1]−k[n]u^T[n]P[n−1])',
          'P[0]=δ^{−1}I',
          'w_{LMS}[n]=w_{LMS}[n−1]+μ e[n]u[n]'
        ],
        theory: [
          'Le RLS minimise exactement le critère des moindres carrés pondéré par λ^{n−i}, régularisé par δλ^n‖w‖² ; le LMS suit un gradient stochastique. Courbes moyennées sur 20 réalisations, 400 échantillons, bruit de mesure blanc gaussien. Avec une entrée colorée, la dispersion des valeurs propres de R ralentit le LMS mais pas le RLS. Le coût du RLS est O(L²) par échantillon contre O(L) pour le LMS ; la stabilité numérique du RLS en précision finie n’est pas étudiée ici.',
          'RLS exactly minimizes the λ^{n−i}-weighted least-squares cost regularized by δλ^n‖w‖²; LMS follows a stochastic gradient. Curves averaged over 20 runs, 400 samples, white Gaussian measurement noise. With a coloured input, the eigenvalue spread of R slows LMS but not RLS. RLS costs O(L²) per sample versus O(L) for LMS; finite-precision numerical stability of RLS is not studied here.'
        ],
        run: s => {
          const L = 4,
            N = 400,
            K = 20,
            h = [0.8, -0.45, 0.25, 0.1],
            rho = s.input === 'colored' ? 0.9 : 0,
            Rm = Array.from({ length: L }, (_, i) =>
              Array.from({ length: L }, (_, j) => rho ** Math.abs(i - j))
            ),
            outPower = h.reduce(
              (acc, hi, i) => acc + h.reduce((t, hj, j) => t + hi * hj * Rm[i][j], 0),
              0
            ),
            sigma2 = outPower * 10 ** (-s.snr / 10),
            Jr = new Array(N).fill(0),
            Jl = new Array(N).fill(0),
            xs = [],
            ds = [];
          let wR0, wL0;
          for (let k = 0; k < K; k++) {
            const g = d.gaussian(500 + 7 * k),
              x = new Array(N);
            x[0] = g();
            for (let n = 1; n < N; n++) x[n] = rho * x[n - 1] + Math.sqrt(1 - rho * rho) * g();
            // Regressor u[n] = [x[n], x[n−1], …] with zeros before n = 0 (prewindowing).
            const un = new Float64Array(L),
              dd = new Array(N),
              w = new Float64Array(L),
              v = new Float64Array(L),
              P = new Float64Array(L * L),
              Pu = new Float64Array(L),
              noise = Math.sqrt(sigma2);
            for (let i = 0; i < L; i++) P[i * L + i] = 1 / s.delta;
            for (let n = 0; n < N; n++) {
              for (let i = 0; i < L; i++) un[i] = n - i >= 0 ? x[n - i] : 0;
              let clean = 0;
              for (let i = 0; i < L; i++) clean += h[i] * un[i];
              dd[n] = clean + noise * g();
              // RLS: a priori error, gain k = P u / (λ + uᵀ P u), Riccati update of P.
              let yR = 0,
                den = s.lambda;
              for (let i = 0; i < L; i++) {
                yR += w[i] * un[i];
                let acc = 0;
                for (let j = 0; j < L; j++) acc += P[i * L + j] * un[j];
                Pu[i] = acc;
              }
              for (let i = 0; i < L; i++) den += un[i] * Pu[i];
              const eR = dd[n] - yR;
              for (let i = 0; i < L; i++) w[i] += (Pu[i] / den) * eR;
              for (let i = 0; i < L; i++)
                for (let j = 0; j < L; j++)
                  P[i * L + j] = (P[i * L + j] - (Pu[i] * Pu[j]) / den) / s.lambda;
              Jr[n] += (eR * eR) / K;
              // LMS on the same data.
              let yL = 0;
              for (let i = 0; i < L; i++) yL += v[i] * un[i];
              const eL = dd[n] - yL;
              for (let i = 0; i < L; i++) v[i] += s.mu * eL * un[i];
              Jl[n] += (eL * eL) / K;
            }
            if (k === 0) {
              wR0 = Array.from(w);
              wL0 = Array.from(v);
            }
            xs.push(x);
            ds.push(dd);
          }
          const hh = dot(h, h),
            mis = w => db(w.reduce((acc, wi, i) => acc + (wi - h[i]) ** 2, 0) / hh),
            tail = J => mean(J.slice(N - 100)),
            ev = eigSym(Rm),
            spread = Math.max(...ev) / Math.min(...ev);
          return {
            metrics: [
              [
                tr('EQM finale RLS (100 dern.)', 'RLS final MSE (last 100)'),
                db(tail(Jr)).toFixed(2) + ' dB'
              ],
              [
                tr('EQM finale LMS (100 dern.)', 'LMS final MSE (last 100)'),
                db(tail(Jl)).toFixed(2) + ' dB'
              ],
              [tr('Plancher de bruit σ²', 'Noise floor σ²'), db(sigma2).toFixed(2) + ' dB'],
              [tr('Désalignement RLS', 'RLS misalignment'), mis(wR0).toFixed(2) + ' dB'],
              [tr('Désalignement LMS', 'LMS misalignment'), mis(wL0).toFixed(2) + ' dB'],
              [
                tr('Dispersion des valeurs propres χ(R)', 'Eigenvalue spread χ(R)'),
                spread.toFixed(2)
              ]
            ],
            plots: [
              chart(
                tr(
                  'Courbes d’apprentissage (moyenne de 20 réalisations)',
                  'Learning curves (average of 20 runs)'
                ),
                'RLS / LMS / σ²',
                [
                  line(xy(Jr.map(db))),
                  line(xy(Jl.map(db)), B),
                  line(
                    [
                      { x: 0, y: db(sigma2) },
                      { x: N - 1, y: db(sigma2) }
                    ],
                    A
                  )
                ],
                { xlabel: 'n', ylabel: tr('EQM (dB)', 'MSE (dB)') }
              ),
              chart(
                tr(
                  'Coefficients : vrais et estimés (réalisation 1)',
                  'Taps: true and estimated (run 1)'
                ),
                tr('vrais / RLS / LMS', 'true / RLS / LMS'),
                [
                  line(
                    h.map((y, i) => ({ x: i - 0.2, y })),
                    A,
                    'stems'
                  ),
                  line(
                    wR0.map((y, i) => ({ x: i, y })),
                    C,
                    'dots',
                    { radius: 5 }
                  ),
                  line(
                    wL0.map((y, i) => ({ x: i + 0.2, y })),
                    B,
                    'dots',
                    { radius: 5 }
                  )
                ],
                { xlabel: tr('indice du coefficient', 'tap index'), ylabel: 'w', xlim: [-0.6, 3.6] }
              )
            ],
            inputs: { x: xs, d: ds, h, sigma2, rho, wRls: wR0, wLms: wL0 }
          };
        }
      },
      ['haykin2014', 'widrow1960'],
      [
        { input: 'white' },
        { lambda: 1, delta: 1 },
        { lambda: 0.95, mu: 0.05, snr: 10 },
        { input: 'white', mu: 0.1, delta: 0.001, snr: 0 },
        { mu: 0.002, snr: 40, lambda: 0.995 }
      ]
    ),

    // 2 — Bilinear Butterworth design.
    add(
      {
        id: 'bilinear',
        chapter: 'filters',
        icon: '⌒',
        name: ['Transformation bilinéaire', 'Bilinear transform'],
        desc: [
          'Concevez un filtre de Butterworth numérique à partir du prototype analogique et observez l’effet de la prédistorsion fréquentielle.',
          'Design a digital Butterworth filter from its analog prototype and observe the effect of frequency pre-warping.'
        ],
        fields: [
          ch(
            'type',
            'Type',
            'Type',
            [
              ['lowpass', 'Passe-bas', 'Low-pass'],
              ['highpass', 'Passe-haut', 'High-pass']
            ],
            'lowpass'
          ),
          r('order', 'Ordre N', 'Order N', 1, 8, 1, 4),
          r('fc', 'Fréquence de coupure', 'Cutoff frequency', 100, 3900, 50, 3000, 'Hz'),
          ch(
            'prewarp',
            'Prédistorsion',
            'Pre-warping',
            [
              ['on', 'Activée', 'On'],
              ['off', 'Désactivée', 'Off']
            ],
            'on'
          )
        ],
        math: [
          'abs(H_a(jΩ))^2=frac{1}{1+(Ω/Ω_c)^{2N}}',
          's=2f_s frac{1−z^{−1}}{1+z^{−1}}',
          'Ω_c=2f_s text{tan|tan}(frac{π f_c}{f_s}) text{(prédistorsion)|(pre-warping)}',
          'f_{−3 dB}=frac{f_s}{π} text{arctan|arctan}(frac{π f_c}{f_s}) text{(sans prédistorsion)|(without pre-warping)}'
        ],
        theory: [
          'fₛ = 8 kHz. La transformation bilinéaire envoie tout l’axe jΩ sur le cercle unité, ce qui comprime les fréquences selon ω = 2 arctan(Ω/2fₛ). Sans prédistorsion, la coupure numérique tombe sous la valeur demandée, d’autant plus que f_c approche fₛ/2 ; avec prédistorsion, |H(f_c)| vaut exactement −3,01 dB. Les zéros sont en z = −1 (passe-bas) ou z = 1 (passe-haut). Réponse calculée sous forme pôles-zéros ; coefficients en double précision, sans quantification.',
          'fₛ = 8 kHz. The bilinear transform maps the whole jΩ axis onto the unit circle, compressing frequencies as ω = 2 arctan(Ω/2fₛ). Without pre-warping the digital cutoff falls below the requested value, the more so as f_c approaches fₛ/2; with pre-warping |H(f_c)| is exactly −3.01 dB. Zeros lie at z = −1 (low-pass) or z = 1 (high-pass). Response evaluated in pole-zero form; double-precision coefficients, no quantization.'
        ],
        run: s => {
          const fs = 8000,
            hp = s.type === 'highpass',
            f = butterBilinear(s.order, s.fc, fs, s.type, s.prewarp === 'on'),
            grid = Array.from({ length: 401 }, (_, i) => (i * fs) / 2 / 400),
            mag = grid.map(fr => ({ x: fr, y: Math.max(-300, 20 * Math.log10(f.response(fr))) })),
            target = grid.map(fr => {
              const ratio = hp ? s.fc / Math.max(fr, 1e-9) : fr / s.fc;
              return { x: fr, y: Math.max(-300, -10 * Math.log10(1 + ratio ** (2 * s.order))) };
            });
          // −3 dB frequency by bisection (Butterworth magnitude is monotonic).
          let lo = 1e-6,
            hi = fs / 2 - 1e-6;
          for (let i = 0; i < 100; i++) {
            const mid = (lo + hi) / 2,
              above = f.response(mid) ** 2 > 0.5;
            if (above !== hp) lo = mid;
            else hi = mid;
          }
          const f3 = (lo + hi) / 2,
            maxPole = Math.max(...f.poles.map(cabs)),
            circle = Array.from({ length: 181 }, (_, i) => ({
              x: Math.cos((i * Math.PI) / 90),
              y: Math.sin((i * Math.PI) / 90)
            }));
          return {
            metrics: [
              ['|H(f_c)|', (20 * Math.log10(f.response(s.fc))).toFixed(3) + ' dB'],
              [tr('Fréquence à −3 dB', '−3 dB frequency'), f3.toFixed(2) + ' Hz'],
              [
                tr('Erreur due à la distorsion fréquentielle', 'Frequency-warping error'),
                (f3 - s.fc).toFixed(2) + ' Hz'
              ],
              [tr('Module maximal des pôles', 'Largest pole magnitude'), maxPole.toFixed(5)],
              [
                tr('Stabilité', 'Stability'),
                maxPole < 1 ? tr('Stable', 'Stable') : tr('Instable', 'Unstable')
              ]
            ],
            plots: [
              chart(
                tr('Réponse en amplitude', 'Magnitude response'),
                tr('numérique / analogique visée', 'digital / analog target'),
                [
                  line(mag),
                  line(target, B, 'line', { alpha: 0.7 }),
                  line([{ x: s.fc, y: -3.0103 }], A, 'dots', { radius: 5 })
                ],
                { xlabel: 'f (Hz)', ylabel: 'dB', ylim: [-80, 5] }
              ),
              chart(
                tr('Plan z : pôles et zéros', 'z-plane: poles and zeros'),
                tr('pôles / zéros', 'poles / zeros'),
                [
                  line(circle, '#5d6b70'),
                  line(
                    f.poles.map(p => ({ x: p.re, y: p.im })),
                    C,
                    'dots',
                    { radius: 5 }
                  ),
                  line(
                    f.zeros.map(z => ({ x: z.re, y: z.im })),
                    A,
                    'dots',
                    { radius: 6 }
                  )
                ],
                { xlim: [-1.3, 1.3], ylim: [-1.3, 1.3], xlabel: 'Re', ylabel: 'Im', equal: true }
              )
            ],
            inputs: { fs, b: f.b, a: f.a, f3, poles: f.poles.map(p => [p.re, p.im]) }
          };
        }
      },
      ['oppenheim2010', 'lyons2010'],
      [
        { type: 'highpass' },
        { prewarp: 'off' },
        { type: 'highpass', prewarp: 'off', order: 8, fc: 300 },
        { order: 1, fc: 100 },
        { order: 8, fc: 3900 },
        { prewarp: 'off', fc: 3900, order: 2 }
      ]
    ),

    // 3 — Polyphase rational resampling.
    add(
      {
        id: 'polyphase',
        chapter: 'digital',
        icon: '⫶',
        name: ['Rééchantillonnage polyphasé', 'Polyphase resampling'],
        desc: [
          'Changez la cadence d’un signal d’un facteur L/M avec un filtre polyphasé et mesurez l’économie de calcul.',
          'Change the sampling rate by L/M with a polyphase filter and measure the computational saving.'
        ],
        fields: [
          r('L', 'Suréchantillonnage L', 'Interpolation L', 1, 5, 1, 3),
          r('M', 'Sous-échantillonnage M', 'Decimation M', 1, 5, 1, 2),
          r('K', 'Demi-longueur (lobes)', 'Half length (lobes)', 2, 10, 1, 6),
          ch(
            'window',
            'Fenêtre',
            'Window',
            [
              ['hamming', 'Hamming', 'Hamming'],
              ['blackman', 'Blackman', 'Blackman']
            ],
            'hamming'
          )
        ],
        math: [
          'y[m]=sum{k} h[k] v[mM−k]',
          'v[n]=x[n/L] text{si L divise n, 0 sinon|if L divides n, 0 otherwise}',
          'y[m]=sum{i} h[iL+φ_m] x[frac{mM−φ_m}{L}−i]',
          'φ_m=(mM) mod L',
          'f_c=frac{1}{2 text{max|max}(L,M)}'
        ],
        theory: [
          'Entrée à 1 kHz : 60 Hz + 0,5 × 210 Hz, 96 échantillons. Filtre à fenêtre de longueur N = 2K·max(L, M, 2) + 1, gain L, coupure 1/(2 max(L, M)) cycle par échantillon à la cadence L·fₛ (demi-bande si L = M = 1). La forme polyphasée n’évalue que les coefficients qui rencontrent un échantillon non nul et seulement les sorties conservées : le résultat est identique à suréchantillonner, filtrer puis décimer. Le retard de groupe (N − 1)/2 est compensé à l’affichage ; transitoires de bord conservés.',
          'Input at 1 kHz: 60 Hz + 0.5 × 210 Hz, 96 samples. Windowed filter of length N = 2K·max(L, M, 2) + 1, gain L, cutoff 1/(2 max(L, M)) cycles per sample at rate L·fₛ (half-band when L = M = 1). The polyphase form only evaluates the taps that meet a non-zero sample, and only the kept outputs: the result is identical to upsampling, filtering then decimating. The (N − 1)/2 group delay is compensated in the display; edge transients are kept.'
        ],
        run: s => {
          const fs = 1000,
            nx = 96,
            L = s.L,
            M = s.M,
            top = Math.max(L, M, 2),
            fc = 1 / (2 * top),
            N = 2 * s.K * top + 1,
            x = Array.from(
              { length: nx },
              (_, n) =>
                Math.sin((2 * Math.PI * 60 * n) / fs) + 0.5 * Math.sin((2 * Math.PI * 210 * n) / fs)
            ),
            h = windowedSinc(N, fc, s.window).map(v => v * L),
            { y, mults } = polyphaseResample(x, h, L, M);
          // Reference direct form: zero-stuffing, full convolution, then keep one sample in M.
          const v = new Array((nx - 1) * L + 1).fill(0);
          x.forEach((val, i) => (v[i * L] = val));
          const full = d.convolve(v, h),
            direct = y.map((_, m) => full[m * M]),
            directMults = N * full.length,
            diff = Math.max(...y.map((val, m) => Math.abs(val - direct[m]))),
            g = (a, b) => (b ? g(b, a % b) : a),
            q = g(L, M),
            delay = (N - 1) / 2,
            out = y
              .map((val, m) => ({ x: (m * M - delay) / (L * fs), y: val }))
              .filter(p => p.x >= 0 && p.x <= (nx - 1) / fs),
            freqs = Array.from({ length: 401 }, (_, i) => ((i / 400) * L * fs) / 2),
            respDb = freqs.map(f => {
              const z = d.freqResponse(h, [1], (2 * Math.PI * f) / (L * fs));
              return { x: f, y: Math.max(-300, 20 * Math.log10(Math.hypot(z.re, z.im))) };
            });
          return {
            metrics: [
              [tr('Rapport réduit L/M', 'Reduced ratio L/M'), L / q + '/' + M / q],
              [tr('Cadence de sortie', 'Output rate'), ((fs * L) / M).toFixed(1) + ' Hz'],
              [tr('Longueur du filtre N', 'Filter length N'), N],
              [tr('Multiplications polyphasées', 'Polyphase multiplications'), mults],
              [tr('Multiplications en forme directe', 'Direct-form multiplications'), directMults],
              [
                tr('Gain de calcul', 'Computational saving'),
                (directMults / mults).toFixed(1) + ' ×'
              ],
              [
                tr('Écart max polyphasé / direct', 'Max polyphase/direct difference'),
                diff.toExponential(1)
              ]
            ],
            plots: [
              chart(
                tr('Entrée et sortie rééchantillonnée', 'Input and resampled output'),
                'x[n] / y[m]',
                [
                  line(xy(x, fs), B, 'dots', { radius: 2.5 }),
                  line(out),
                  line(out, C, 'dots', { radius: 1.8 })
                ],
                { xlabel: 't (s)', ylabel: 'A' }
              ),
              chart(
                tr('Filtre prototype à la cadence L·fₛ', 'Prototype filter at rate L·fₛ'),
                '20 log₁₀ |H(f)|',
                [line(respDb, A)],
                { xlabel: 'f (Hz)', ylabel: 'dB', ylim: [-110, 15] }
              )
            ],
            inputs: { x, h, y, fs, N, fc, mults }
          };
        }
      },
      ['vaidyanathan1993', 'oppenheim2010'],
      [
        { window: 'blackman' },
        { L: 1, M: 5 },
        { L: 5, M: 1 },
        { L: 1, M: 1 },
        { L: 4, M: 2, K: 10 },
        { L: 2, M: 3, K: 2, window: 'blackman' }
      ]
    ),

    // 4 — Linear prediction (Levinson–Durbin).
    add(
      {
        id: 'lpc',
        chapter: 'detection',
        icon: '⌇',
        name: ['Prédiction linéaire (LPC)', 'Linear prediction (LPC)'],
        desc: [
          'Estimez un modèle autorégressif par la récursion de Levinson–Durbin et comparez son spectre au périodogramme.',
          'Estimate an autoregressive model with the Levinson–Durbin recursion and compare its spectrum with the periodogram.'
        ],
        fields: [
          ch(
            'source',
            'Signal',
            'Signal',
            [
              ['ar', 'Processus AR(4)', 'AR(4) process'],
              ['vowel', 'Voyelle synthétique /a/', 'Synthetic vowel /a/']
            ],
            'ar'
          ),
          r('p', 'Ordre p', 'Order p', 1, 20, 1, 4)
        ],
        math: [
          'x̂[n]=−sum{k=1}{p} a_k x[n−k]',
          'k_m=−frac{r[m]+sum{j=1}{m−1} a_j^{(m−1)} r[m−j]}{E_{m−1}}',
          'E_m=(1−k_m^2)E_{m−1}',
          'S_{AR}(ω)=frac{E_p}{abs(1+sum{k=1}{p} a_k e^{−jωk})^2}'
        ],
        theory: [
          'Méthode d’autocorrélation : 1 024 échantillons à 8 kHz pondérés par une fenêtre de Hamming, autocorrélation biaisée normalisée par Σw². Le processus AR(4) a des pôles de module 0,97 et 0,90 à 800 Hz et 2 200 Hz, excitation blanche de variance 1 : son spectre vrai est connu. La voyelle synthétique est un train d’impulsions à 100 Hz filtré par trois formants (730, 1 090, 2 440 Hz) : l’excitation n’est pas blanche et la courbe « vraie » est l’enveloppe du conduit vocal. La fenêtre garantit |k_m| < 1, donc un modèle stable.',
          'Autocorrelation method: 1,024 samples at 8 kHz weighted by a Hamming window, biased autocorrelation normalized by Σw². The AR(4) process has poles of radius 0.97 and 0.90 at 800 Hz and 2,200 Hz, white excitation of variance 1: its true spectrum is known. The synthetic vowel is a 100 Hz pulse train filtered by three formants (730, 1,090, 2,440 Hz): the excitation is not white and the “true” curve is the vocal-tract envelope. The window guarantees |k_m| < 1, hence a stable model.'
        ],
        run: s => {
          const fs = 8000,
            n = 1024,
            pairs =
              s.source === 'vowel'
                ? [
                    [730, 60],
                    [1090, 90],
                    [2440, 120]
                  ].map(([F, bw]) => [Math.exp((-Math.PI * bw) / fs), (2 * Math.PI * F) / fs])
                : [
                    [0.97, (2 * Math.PI * 800) / fs],
                    [0.9, (2 * Math.PI * 2200) / fs]
                  ],
            aTrue = pairs.reduce(
              (acc, [rad, th]) => {
                const sec = [1, -2 * rad * Math.cos(th), rad * rad],
                  out = new Array(acc.length + 2).fill(0);
                acc.forEach((v, i) => sec.forEach((c, j) => (out[i + j] += v * c)));
                return out;
              },
              [1]
            ),
            sigmaE = s.source === 'vowel' ? 1 / 80 : 1,
            g = d.gaussian(77),
            burn = 400,
            total = n + burn,
            e = Array.from({ length: total }, (_, i) =>
              s.source === 'vowel' ? (i % 80 === 0 ? 1 : 0) + 0.003 * g() : g()
            ),
            xx = new Array(total).fill(0);
          for (let i = 0; i < total; i++) {
            let acc = e[i];
            for (let k = 1; k < aTrue.length; k++) if (i - k >= 0) acc -= aTrue[k] * xx[i - k];
            xx[i] = acc;
          }
          const x = xx.slice(burn),
            w = Array.from(
              { length: n },
              (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1))
            ),
            xw = x.map((v, i) => v * w[i]),
            ww = w.reduce((acc, v) => acc + v * v, 0),
            rr = Array.from({ length: s.p + 1 }, (_, k) => {
              let acc = 0;
              for (let i = 0; i + k < n; i++) acc += xw[i] * xw[i + k];
              return acc / ww;
            }),
            { a, k, E } = levinson(rr, s.p),
            X = d.fft(xw),
            half = n / 2,
            freq = Array.from({ length: half + 1 }, (_, i) => (i * fs) / n),
            arSpec = (coef, gain) =>
              freq.map(f => {
                const om = (2 * Math.PI * f) / fs;
                let re = 0,
                  im = 0;
                coef.forEach((c, j) => {
                  re += c * Math.cos(om * j);
                  im -= c * Math.sin(om * j);
                });
                return { x: f, y: db(gain / (re * re + im * im)) };
              }),
            pgram = freq.map((f, i) => ({ x: f, y: db((X.re[i] ** 2 + X.im[i] ** 2) / ww) })),
            maxK = Math.max(...k.map(Math.abs)),
            coefErr =
              s.source === 'ar'
                ? Math.sqrt(
                    Array.from(
                      { length: Math.max(a.length, aTrue.length) },
                      (_, i) => ((a[i] || 0) - (aTrue[i] || 0)) ** 2
                    ).reduce((u, v) => u + v, 0)
                  ).toFixed(4)
                : '—';
          return {
            metrics: [
              [tr('Gain de prédiction', 'Prediction gain'), db(rr[0] / E).toFixed(2) + ' dB'],
              [tr('Puissance d’erreur E_p', 'Error power E_p'), E.toExponential(4)],
              [
                tr('Coefficient de réflexion max |k_m|', 'Largest reflection coefficient |k_m|'),
                maxK.toFixed(4)
              ],
              [
                tr('Stabilité du modèle', 'Model stability'),
                maxK < 1 ? tr('Stable', 'Stable') : tr('Instable', 'Unstable')
              ],
              [tr('Écart aux coefficients vrais', 'Distance to true coefficients'), coefErr]
            ],
            plots: [
              chart(
                tr(
                  'Spectre : périodogramme, modèle AR, référence',
                  'Spectrum: periodogram, AR model, reference'
                ),
                tr('périodogramme / modèle AR / vrai', 'periodogram / AR model / true'),
                [
                  line(pgram, '#5d6b70'),
                  line(arSpec(a, E)),
                  line(arSpec(aTrue, sigmaE), A, 'line', { alpha: 0.8 })
                ],
                { xlabel: 'f (Hz)', ylabel: tr('densité (dB)', 'density (dB)') }
              ),
              chart(
                tr('Coefficients de réflexion', 'Reflection coefficients'),
                'k_m',
                [
                  line(
                    k.map((v, i) => ({ x: i + 1, y: v })),
                    B,
                    'stems'
                  )
                ],
                { xlabel: 'm', ylabel: 'k', ylim: [-1.1, 1.1] }
              )
            ],
            inputs: { x, a, k, E, r: rr, aTrue, sigmaE, fs }
          };
        }
      },
      ['kay1993', 'oppenheim2010', 'proakis2008'],
      [
        { source: 'vowel', p: 12 },
        { p: 1 },
        { p: 20 },
        { source: 'vowel', p: 20 },
        { source: 'vowel', p: 2 }
      ]
    ),

    // 5 — Goertzel DTMF detection.
    (() => {
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'],
        grid = [
          ['1', '2', '3'],
          ['4', '5', '6'],
          ['7', '8', '9'],
          ['*', '0', '#']
        ],
        low = [697, 770, 852, 941],
        high = [1209, 1336, 1477, 1633],
        pad = [
          ['1', '2', '3', 'A'],
          ['4', '5', '6', 'B'],
          ['7', '8', '9', 'C'],
          ['*', '0', '#', 'D']
        ];
      return add(
        {
          id: 'goertzel',
          chapter: 'audio',
          icon: '☎',
          name: ['Détection DTMF (Goertzel)', 'DTMF detection (Goertzel)'],
          desc: [
            'Décodez une touche de clavier téléphonique avec l’algorithme de Goertzel, qui calcule seulement les 8 raies utiles de la DFT.',
            'Decode a telephone keypad digit with the Goertzel algorithm, which computes only the 8 useful DFT bins.'
          ],
          fields: [
            ch(
              'digit',
              'Touche',
              'Key',
              keys.map(k => [k, k, k]),
              '5'
            ),
            r('noise', 'Écart type du bruit', 'Noise standard deviation', 0, 2, 0.05, 0.2)
          ],
          math: [
            's[n]=x[n]+2cos(frac{2πk}{N})s[n−1]−s[n−2]',
            'abs(X[k])^2=s^2[N−1]+s^2[N−2]−2cos(frac{2πk}{N})s[N−1]s[N−2]',
            'k=round(frac{N f}{f_s})'
          ],
          theory: [
            'fₛ = 8 kHz, bloc de N = 205 échantillons (choix classique pour les 8 fréquences DTMF), deux sinusoïdes d’amplitude 0,5 et bruit blanc gaussien. La puissance de Goertzel est exactement |X[k]|² de la DFT, pour une seule raie et un coût d’une multiplication réelle par échantillon. Règle de décision simplifiée : dans chaque groupe, la raie maximale doit dépasser la suivante d’au moins 6 dB, sinon la touche est rejetée. Les contraintes normatives (durée, torsion, harmoniques) ne sont pas modélisées.',
            'fₛ = 8 kHz, block of N = 205 samples (the classic choice for the 8 DTMF frequencies), two sinusoids of amplitude 0.5 and white Gaussian noise. The Goertzel power is exactly the DFT |X[k]|², for one bin at a cost of one real multiplication per sample. Simplified decision rule: in each group, the largest bin must exceed the next one by at least 6 dB, otherwise the key is rejected. Standard constraints (duration, twist, harmonics) are not modelled.'
          ],
          run: s => {
            const fs = 8000,
              N = 205,
              idx = keys.indexOf(String(s.digit)),
              row = Math.floor(idx / 3),
              col = idx % 3,
              g = d.gaussian(205),
              x = Array.from(
                { length: N },
                (_, n) =>
                  0.5 * Math.sin((2 * Math.PI * low[row] * n) / fs) +
                  0.5 * Math.sin((2 * Math.PI * high[col] * n) / fs) +
                  s.noise * g()
              ),
              tones = [...low, ...high],
              bins = tones.map(f => Math.round((N * f) / fs)),
              power = bins.map(k => goertzel(x, k)),
              dft = Array.from({ length: Math.floor(N / 2) + 1 }, (_, k) => {
                let re = 0,
                  im = 0;
                for (let n = 0; n < N; n++) {
                  const ang = (2 * Math.PI * ((k * n) % N)) / N;
                  re += x[n] * Math.cos(ang);
                  im -= x[n] * Math.sin(ang);
                }
                return re * re + im * im;
              }),
              pick = group => {
                const order = group.map((p, i) => [p, i]).sort((u, v) => v[0] - u[0]);
                return { index: order[0][1], margin: db(order[0][0] / order[1][0]) };
              },
              lo = pick(power.slice(0, 4)),
              hi = pick(power.slice(4)),
              ok = lo.margin >= 6 && hi.margin >= 6,
              decoded = ok ? pad[lo.index][hi.index] : tr('rejetée', 'rejected');
            return {
              metrics: [
                [tr('Touche décodée', 'Decoded key'), decoded],
                [
                  tr('Fréquences détectées', 'Detected tones'),
                  low[lo.index] + ' + ' + high[hi.index] + ' Hz'
                ],
                [tr('Marge groupe bas', 'Low-group margin'), lo.margin.toFixed(2) + ' dB'],
                [tr('Marge groupe haut', 'High-group margin'), hi.margin.toFixed(2) + ' dB'],
                [tr('Multiplications réelles (8 raies)', 'Real multiplications (8 bins)'), 8 * N],
                [tr('Touche émise', 'Transmitted key'), grid[row][col]]
              ],
              plots: [
                chart(
                  tr('Bloc analysé (N = 205)', 'Analysed block (N = 205)'),
                  'x[n]',
                  [line(xy(x, fs))],
                  { xlabel: 't (s)', ylabel: 'A' }
                ),
                chart(
                  tr(
                    'Spectre : DFT complète et raies de Goertzel',
                    'Spectrum: full DFT and Goertzel bins'
                  ),
                  tr('DFT complète / Goertzel', 'full DFT / Goertzel'),
                  [
                    line(
                      dft.map((p, k) => ({ x: (k * fs) / N, y: db(p) })),
                      B
                    ),
                    line(
                      bins.map((k, i) => ({ x: (k * fs) / N, y: db(power[i]) })),
                      A,
                      'dots',
                      { radius: 5 }
                    )
                  ],
                  { xlabel: 'f (Hz)', ylabel: '|X[k]|² (dB)' }
                )
              ],
              inputs: { x, bins, power, N, fs }
            };
          }
        },
        ['goertzel1958', 'lyons2010', 'proakis2008'],
        [
          ...keys.filter(k => k !== '5').map(k => ({ digit: k })),
          { noise: 0 },
          { noise: 2 },
          { digit: '#', noise: 1.2 }
        ]
      );
    })(),

    // 6 — Neyman–Pearson detection and ROC.
    add(
      {
        id: 'roc',
        chapter: 'detection',
        icon: '◜',
        name: ['Détection et courbe ROC', 'Detection and ROC curve'],
        desc: [
          'Détectez un signal connu dans un bruit blanc gaussien avec un filtre adapté et comparez la courbe ROC simulée à la théorie.',
          'Detect a known signal in white Gaussian noise with a matched filter and compare the simulated ROC curve with theory.'
        ],
        fields: [
          ch(
            'waveform',
            'Forme d’onde',
            'Waveform',
            [
              ['sine', 'Sinusoïde', 'Sinusoid'],
              ['pulse', 'Impulsion rectangulaire', 'Rectangular pulse'],
              ['code', 'Code ±1 pseudo-aléatoire', 'Pseudo-random ±1 code']
            ],
            'sine'
          ),
          r('snr', 'Énergie E/σ²', 'Energy E/σ²', -10, 15, 0.5, 6, 'dB')
        ],
        math: [
          'T=frac{1}{sqrt{E}} sum{n=0}{N−1} x[n]s[n]',
          'T∣H_0∼N(0,σ^2), T∣H_1∼N(sqrt{E},σ^2)',
          'P_D=Q(Q^{−1}(P_{FA})−d)',
          'd^2=frac{E}{σ^2}',
          'text{ASC|AUC}=Φ(frac{d}{sqrt{2}})'
        ],
        theory: [
          'Signal connu de N = 32 échantillons, d’énergie E fixée par le réglage, bruit blanc gaussien de variance σ² = 1. Le filtre adapté est le test de Neyman–Pearson optimal : les performances ne dépendent que de d² = E/σ², pas de la forme d’onde. Simulation de Monte Carlo : 2 000 essais sous chaque hypothèse, générateur pseudo-aléatoire à graine fixe. Les écarts à la théorie sont statistiques (de l’ordre de √(P(1 − P)/2 000)). Bruit coloré, signal à paramètres inconnus et détection non cohérente ne sont pas traités.',
          'Known signal of N = 32 samples, energy E set by the control, white Gaussian noise of variance σ² = 1. The matched filter is the optimal Neyman–Pearson test: performance depends only on d² = E/σ², not on the waveform. Monte Carlo simulation: 2,000 trials under each hypothesis, fixed-seed pseudo-random generator. Deviations from theory are statistical (about √(P(1 − P)/2,000)). Coloured noise, signals with unknown parameters and non-coherent detection are not covered.'
        ],
        run: s => {
          const N = 32,
            trials = 2000,
            E = 10 ** (s.snr / 10),
            dd = Math.sqrt(E),
            bit = (() => {
              let st = 12345;
              return () => ((st = (Math.imul(1103515245, st) + 12345) >>> 0) >>> 16) & 1;
            })(),
            raw =
              s.waveform === 'pulse'
                ? Array.from({ length: N }, (_, n) => (n < 8 ? 1 : 0))
                : s.waveform === 'code'
                  ? Array.from({ length: N }, () => (bit() ? 1 : -1))
                  : Array.from({ length: N }, (_, n) => Math.sin((2 * Math.PI * 3 * n) / N)),
            scale = Math.sqrt(E / raw.reduce((acc, v) => acc + v * v, 0)),
            sig = raw.map(v => v * scale),
            g = d.gaussian(41),
            examples = { h0: [], h1: [] },
            stat = present =>
              Array.from({ length: trials }, (_, t) => {
                const x = sig.map(v => (present ? v : 0) + g());
                if (t < 8) examples[present ? 'h1' : 'h0'].push(x);
                return dot(x, sig) / dd;
              }),
            T0 = stat(false),
            T1 = stat(true),
            s0 = T0.slice().sort((u, v) => u - v),
            s1 = T1.slice().sort((u, v) => u - v),
            above = (sorted, gamma) => {
              let lo = 0,
                hi = sorted.length;
              while (lo < hi) {
                const mid = (lo + hi) >> 1;
                if (sorted[mid] > gamma) hi = mid;
                else lo = mid + 1;
              }
              return (sorted.length - lo) / sorted.length;
            },
            thresholds = Array.from({ length: 121 }, (_, i) => -4 + ((dd + 8) * i) / 120),
            empirical = thresholds.map(gm => ({ x: above(s0, gm), y: above(s1, gm) })),
            theory = Array.from({ length: 201 }, (_, i) => {
              const pfa = i / 200;
              return { x: pfa, y: i === 0 ? 0 : i === 200 ? 1 : Q(Qinv(pfa) - dd) };
            }),
            gamma01 = s0[trials - trials / 100 - 1],
            pdTh = Q(Qinv(0.01) - dd),
            pdMc = above(s1, gamma01),
            // Mann–Whitney estimate of P(T1 > T0) by merging the two sorted samples.
            auc = (() => {
              let j = 0,
                count = 0;
              for (const v of s1) {
                while (j < trials && s0[j] < v) j++;
                count += j;
              }
              return count / (trials * trials);
            })(),
            width = 0.25,
            start = -4,
            bins = Math.ceil((dd + 8) / width),
            hist = T =>
              Array.from({ length: bins }, (_, b) => {
                const lo = start + b * width,
                  c = T.filter(v => v >= lo && v < lo + width).length;
                return { x: lo + width / 2, y: c / (trials * width) };
              }),
            pdf = mu =>
              Array.from({ length: bins }, (_, b) => ({
                x: start + (b + 0.5) * width,
                y: phi(start + (b + 0.5) * width - mu)
              }));
          return {
            metrics: [
              ['d = √(E/σ²)', dd.toFixed(3)],
              [tr('P_D théorique (P_FA = 0,01)', 'Theoretical P_D (P_FA = 0.01)'), pdTh.toFixed(4)],
              [
                tr('P_D Monte Carlo (P_FA = 0,01)', 'Monte Carlo P_D (P_FA = 0.01)'),
                pdMc.toFixed(4)
              ],
              [
                tr('Aire sous la courbe théorique', 'Theoretical area under curve'),
                (1 - Q(dd / Math.SQRT2)).toFixed(4)
              ],
              [
                tr('Aire sous la courbe Monte Carlo', 'Monte Carlo area under curve'),
                auc.toFixed(4)
              ],
              [
                tr('Seuil empirique (P_FA = 0,01)', 'Empirical threshold (P_FA = 0.01)'),
                gamma01.toFixed(4)
              ]
            ],
            plots: [
              chart(
                tr('Courbe ROC', 'ROC curve'),
                tr('théorie / Monte Carlo / hasard', 'theory / Monte Carlo / chance'),
                [
                  line(theory),
                  line(empirical, B, 'dots', { radius: 2.5 }),
                  line(
                    [
                      { x: 0, y: 0 },
                      { x: 1, y: 1 }
                    ],
                    '#5d6b70'
                  )
                ],
                { xlabel: 'P_FA', ylabel: 'P_D', xlim: [0, 1], ylim: [0, 1], equal: true }
              ),
              chart(
                tr('Statistique du filtre adapté', 'Matched-filter statistic'),
                tr(
                  'histogrammes H₀ / H₁ et densités théoriques',
                  'H₀ / H₁ histograms and theoretical densities'
                ),
                [
                  line(hist(T0), B, 'stems'),
                  line(hist(T1), C, 'stems'),
                  line(pdf(0), B, 'line', { alpha: 0.6 }),
                  line(pdf(dd), A, 'line', { alpha: 0.8 })
                ],
                { xlabel: 'T', ylabel: tr('densité', 'density') }
              )
            ],
            inputs: { T0, T1, signal: sig, examples, d: dd }
          };
        }
      },
      ['kay1998', 'proakis2008'],
      [
        { waveform: 'pulse' },
        { waveform: 'code' },
        { snr: -10 },
        { snr: 15, waveform: 'code' },
        { snr: 0, waveform: 'pulse' }
      ]
    )
  ];
}
