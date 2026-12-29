"""Independent benchmarks for the communication-chain and radar experiments (public/signal/research/comms.js).

check(ctx) returns True when it handled ctx.id. References are computed here from the inputs with NumPy/SciPy
or from closed forms reached by a different computational path; tolerances are justified next to each check.
Monte Carlo results are compared to theory inside binomial confidence bands, never to themselves.
"""
import numpy as np
from scipy import integrate, linalg, signal, stats

LIGHT = 299792458.0


def binomial_ok(k, n, p, z=4.5):
    """k errors in n Bernoulli(p) trials: |k − np| ≤ z·sqrt(np(1−p)) + 2 (continuity / small-count slack).
    z = 4.5 keeps the family-wise false-failure rate below ~1e-4 for the ~30 points checked."""
    return abs(k - n * p) <= z * np.sqrt(n * p * (1 - p)) + 2


# ------------------------------------------------------------------ BER
def pam_bit_error(levels, labels, sigma):
    """Exact bit error probability of nearest-level detection of PAM with given bit labels, Gaussian noise.
    Computed by integrating the Gaussian density over every decision region (scipy.stats.norm)."""
    levels = np.asarray(levels, float)
    order = np.argsort(levels)
    levels, labels = levels[order], [labels[i] for i in order]
    edges = np.concatenate(([-np.inf], (levels[1:] + levels[:-1]) / 2, [np.inf]))
    nbits, total = len(labels[0]), 0.0
    for i, a in enumerate(levels):
        for b in range(nbits):
            for j in range(len(levels)):
                if labels[j][b] != labels[i][b]:
                    total += stats.norm.cdf(edges[j + 1], a, sigma) - stats.norm.cdf(edges[j], a, sigma)
    return total / (len(levels) * nbits)


def ber_reference(mod, ebn0_db):
    # Per-axis PAM view of each constellation; Eb from the constellation's own average energy.
    if mod == 'bpsk':
        levels, labels, es, bits = [-1, 1], [(0,), (1,)], 1.0, 1
    elif mod == 'qpsk':
        levels, labels, es, bits = [-1 / np.sqrt(2), 1 / np.sqrt(2)], [(0,), (1,)], 1.0, 2
    else:  # 16-QAM, Gray 4-PAM per axis
        levels, labels = [-3, -1, 3, 1], [(0, 0), (0, 1), (1, 0), (1, 1)]
        es, bits = 2 * np.mean(np.square(levels)), 4
    eb = es / bits
    n0 = eb / 10 ** (ebn0_db / 10)
    return pam_bit_error(levels, labels, np.sqrt(n0 / 2))


# ----------------------------------------------------------- pulse shaping
def rc_spectrum(f, beta):
    a, lo, hi = abs(f), (1 - beta) / 2, (1 + beta) / 2
    if a <= lo:
        return 1.0
    if a > hi:
        return 0.0
    return 0.5 * (1 + np.cos(np.pi / beta * (a - lo)))


def pulse_from_spectrum(t, beta, root):
    """p(t) = ∫ P(f) e^{j2πft} df = 2 ∫_0^{(1+β)/2} P(f) cos(2πft) df (P real and even), by adaptive quadrature."""
    spec = (lambda f: np.sqrt(rc_spectrum(f, beta))) if root else (lambda f: rc_spectrum(f, beta))
    lo, hi = (1 - beta) / 2, (1 + beta) / 2
    out = []
    for tt in np.atleast_1d(t):
        v = 2 * integrate.quad(lambda f: np.cos(2 * np.pi * f * tt), 0, lo, limit=200)[0] if lo > 0 else 0.0
        if hi > lo:
            v += 2 * integrate.quad(lambda f: spec(f) * np.cos(2 * np.pi * f * tt), lo, hi, limit=200,
                                    epsabs=1e-13, epsrel=1e-12)[0]
        out.append(v)
    return np.array(out)


# ------------------------------------------------------------------ radar
class JsGaussian:
    """Input-fixture replica of core/dsp.js gaussian(): LCG (Numerical Recipes constants) + Box-Muller cosine.
    Reproduces the noise added by the model so the whole map can be recomputed with NumPy."""

    def __init__(self, seed):
        self.s = seed & 0xFFFFFFFF

    def rand(self):
        self.s = (1664525 * self.s + 1013904223) & 0xFFFFFFFF
        return (self.s + 1) / 4294967297

    def __call__(self):
        u1 = self.rand()
        u2 = self.rand()
        return np.sqrt(-2 * np.log(u1)) * np.cos(2 * np.pi * u2)


def range_doppler_reference(s):
    fc, tc, ns, nc = 77e9, 50e-6, 128, int(s['chirps'])
    lam, bw = LIGHT / fc, s['bw'] * 1e6
    slope, fs = bw / tc, ns / tc
    targets = [(s['range'], s['velocity'], 1.0)] + ([(20.0, -7.0, 0.5)] if s['targets'] == 'two' else [])
    sigma = np.sqrt(10 ** (-s['snr'] / 10) / 2)
    g = JsGaussian(97)
    m = np.arange(nc)[:, None]
    n = np.arange(ns)[None, :]
    clean = np.zeros((nc, ns), complex)
    for r0, v, a in targets:
        rm = r0 + v * m * tc
        clean += a * np.exp(1j * (2 * np.pi * 2 * slope * rm * n / (LIGHT * fs) + 4 * np.pi * rm / lam))
    noise = np.empty((nc, ns), complex)
    for i in range(nc):
        for k in range(ns):
            re = sigma * g()
            noise[i, k] = re + 1j * sigma * g()
    x = clean + noise
    x = x * signal.get_window('hann', ns)[None, :] * signal.get_window('hann', nc)[:, None]
    spec = np.fft.fftshift(np.fft.fft(np.fft.fft(x, axis=1), axis=0), axes=0)
    power = np.abs(spec) ** 2
    db = np.maximum(-60, 10 * np.log10(power / power.max() + 1e-30))
    return db, LIGHT / (2 * bw), lam / (2 * nc * tc)


# -------------------------------------------------------------------- PLL
def pll_gains(bn, zeta):
    theta = bn / (zeta + 1 / (4 * zeta))
    den = 1 + 2 * zeta * theta + theta ** 2
    return 4 * zeta * theta / den, 4 * theta ** 2 / den


def check(ctx):
    s, p, eq, true, met = ctx.s, ctx.p, ctx.eq, ctx.true, ctx.met
    L1, L2, L3, L4 = ctx.L1, ctx.L2, ctx.L3, ctx.L4
    if ctx.id == 'ber':
        x, y = p(0, 0, 'x'), p(0, 0, 'y')
        ref = np.log10([ber_reference(s['mod'], v) for v in x])
        # The JS curve uses a Chebyshev erfc fit (fractional error < 1.2e-7 → 5e-8 in log10).
        eq(y, ref, L2, 'theoretical BER = Gaussian integral over Gray decision regions', atol=1e-6, rtol=0)
        ex, ek, en = p(0, 1, 'x'), p(0, 1, 'k'), p(0, 1, 'n')
        true(all(binomial_ok(k, n, ber_reference(s['mod'], e)) for e, k, n in zip(ex, ek, en, strict=True)), L2,
             'every Monte Carlo BER point inside its binomial 4.5σ band around theory', over=ex)
        pb = ber_reference(s['mod'], s['eb'])
        eq(met(1), pb, L2, 'displayed theoretical BER', atol=0, rtol=2e-6)
        k, n = met(2), met(3)
        true(binomial_ok(k, n, pb), L2, 'measured point inside binomial band')
        eq(met(0), k / n, L4, 'displayed BER = errors / bits', atol=0, rtol=1e-4)
        ideal = p(1, 1, 'x') ** 2 + p(1, 1, 'y') ** 2
        eq(np.mean(ideal), 1.0, L4, 'displayed constellation normalized to Es = 1', atol=1e-12, rtol=0)
        return True

    if ctx.id == 'raisedcosine':
        beta, root = s['beta'], s['shape'] == 'rrc'
        t, h = p(0, 0, 'x'), p(0, 0, 'y')
        hq = pulse_from_spectrum(t, beta, root)
        # quad tolerance 1e-12; JS uses closed forms (including the removable singularities).
        eq(h, hq, L2, 'pulse = inverse Fourier transform of its spectrum (quadrature)', atol=1e-8, rtol=0)
        dt, mid = 1 / 16, len(t) // 2
        ints = np.arange(len(t))[(np.arange(len(t)) - mid) % 16 == 0]
        if not root:
            true(np.max(np.abs(hq[ints[ints != mid]])) < 1e-9, L2, 'Nyquist criterion: p(kT) = 0 for k ≠ 0')
        isi_p = np.max(np.abs(hq[ints[ints != mid]])) / abs(hq[mid])
        eq(met(0), isi_p, L2, 'displayed ISI of p(kT)', atol=1e-9, rtol=2e-3)
        # FFT of the sampled pulse (centre at index 0), NumPy.
        buf = np.zeros(2048)
        buf[(np.arange(len(h)) - mid) % 2048] = h * dt
        X = np.fft.fft(buf)
        k = np.arange(1025)
        f = k * 16 / 2048
        sel = f <= 1.2
        eq(p(1, 0, 'y'), np.abs(X[k[sel]]), L1, 'numpy FFT of the sampled pulse', atol=1e-12, rtol=0)
        # Truncation to ±6T: |FFT − P(f)| ≤ dt·Σ_{|t|>6}|p(t)| (tail beyond 40T neglected → factor 1.5).
        tail_t = np.arange(6 + dt, 40, dt)
        tail = 2 * dt * np.sum(np.abs(pulse_from_spectrum(tail_t, beta, root)))
        ideal = np.array([np.sqrt(rc_spectrum(v, beta)) if root else rc_spectrum(v, beta) for v in f[sel]])
        # Only claimed when the bound is informative (< 10 % of the peak); for β → 0 the sinc tails are too long.
        if 1.5 * tail < 0.1:
            eq(p(1, 0, 'y'), ideal, L2, 'spectrum vs analytic P(f) within the truncation bound',
               atol=1.5 * tail + 1e-6, rtol=0)
        conv = np.convolve(h, h) * dt
        c0 = 2 * mid
        show = np.abs((np.arange(len(conv)) - c0) * dt) <= 6 + 1e-9
        eq(p(2, 0, 'y'), conv[show], L1, 'numpy convolution p∗p', atol=1e-12, rtol=0)
        cints = np.arange(len(conv))[(np.arange(len(conv)) - c0) % 16 == 0]
        isi_c = np.max(np.abs(conv[cints[cints != c0]])) / abs(conv[c0])
        eq(met(1), isi_c, L1, 'displayed ISI after matched filter', atol=1e-12, rtol=2e-3)
        if root and 3 * np.max(np.abs(h)) * tail < 0.1:
            rc = pulse_from_spectrum((np.arange(len(conv))[show] - c0) * dt, beta, False)
            eq(p(2, 0, 'y'), rc, L2, 'RRC ∗ RRC = RC within the truncation bound',
               atol=3 * np.max(np.abs(h)) * tail + 1e-6, rtol=0)  # |Σ_outside p p| ≤ 2·max|p|·tail, ×1.5
        nb = 1024
        e = np.abs(X[:nb + 1]) ** 2 * np.where((k == 0) | (k == nb), 1, 2)
        frac = 100 * e[f > (1 + beta) / 2 + 1e-12].sum() / e.sum()
        eq(met(3), frac, L1, 'out-of-band energy from the numpy FFT', atol=1e-12, rtol=6e-3)
        return True

    if ctx.id == 'equalization':
        rho, L = s['isi'], int(round(s['taps']))
        h = np.array([rho, 1, rho / 2])
        h = h / np.linalg.norm(h)
        D, nv = (L - 1) // 2 + 1, 10 ** (-s['snr'] / 10)
        w, comb = p(1, 0, 'y'), p(1, 1, 'y')
        eq(comb, np.convolve(h, w), L1, 'numpy convolution h∗w', atol=1e-12, rtol=0)
        rh = np.array([np.dot(h[:len(h) - k], h[k:]) if k < len(h) else 0.0 for k in range(L)])
        rhs = np.array([h[D - k] if 0 <= D - k < len(h) else 0.0 for k in range(L)])
        w_mmse = linalg.solve_toeplitz(rh + nv * (np.arange(L) == 0), rhs)
        if s['method'] in ('zf', 'mmse'):
            col = rh + (nv if s['method'] == 'mmse' else 0) * (np.arange(L) == 0)
            eq(w, linalg.solve_toeplitz(col, rhs), L1, 'scipy solve_toeplitz of the normal equations',
               atol=1e-10, rtol=1e-8)

        def mse(taps):
            c = np.convolve(h, taps)
            return np.sum((c - (np.arange(len(c)) == D)) ** 2) + nv * np.sum(taps ** 2)

        J = mse(w)
        eq(met(2), J, L3, 'displayed J(w) recomputed from the taps', atol=0, rtol=2e-4)
        # 2000 evaluation symbols: the relative standard deviation of a mean of |e|² is ≈ 1/√2000 ≈ 2.2 %
        # (exponential-like error power); 12 % ≈ 5σ.
        eq(met(1), J, L2, 'measured MSE vs analytic MSE of the frozen filter', atol=1e-4, rtol=0.12)
        before = (np.sum(h ** 2) - h[1] ** 2 + nv) / h[1] ** 2
        eq(met(0), before, L2, 'measured MSE without equalizer vs analytic ISI + noise', atol=1e-4, rtol=0.12)
        jmin = mse(w_mmse)
        true(J >= jmin * (1 - 1e-9), L4, 'Wiener optimality: J(w) ≥ J(w_MMSE)')
        if s['method'] == 'lms':
            misadj = 0.01 * L * (1 + nv) / 2  # M ≈ μ·tr(R)/2 (small step size)
            true(J <= jmin * (1 + 4 * misadj) + 1e-6, L2, 'LMS excess MSE within 4× the theoretical misadjustment')
        if rho >= 0.4:
            true(met(4) <= met(3), L4, 'equalization does not increase the symbol error rate')
        return True

    if ctx.id == 'pll':
        kp, ki = pll_gains(s['bn'], s['zeta'])
        eq([met(3), met(4)], [kp, ki], L3, 'loop gains from the design formulas', atol=0, rtol=1e-8)
        theta = np.deg2rad(p(1, 0, 'y'))
        err = p(0, 0, 'y')
        lin = np.rad2deg(signal.lfilter([1, -2, 1], [1, kp + ki - 2, 1 - kp], theta))
        if s['detector'] == 'linear':
            eq(err, lin, L1, 'scipy lfilter of the closed-loop error transfer function', atol=1e-9, rtol=0)
        elif s['step'] <= 5 and s['df'] == 0:
            # |sin e − e| ≤ |e|³/6 ≤ 1.1e-4 rad for |e| ≤ 5°: the nonlinear loop stays within 0.02° of the linear one.
            eq(err, lin, L2, 'small-error sine detector ≈ linear loop (scipy lfilter)', atol=0.02, rtol=0)
        if s['bn'] >= 0.02:
            true(abs(met(0)) < 0.05, L2, 'final value theorem: type-2 loop has zero steady-state error')
        hz = signal.lfilter([0, kp + ki, -kp], [1, kp + ki - 2, 1 - kp], np.r_[1.0, np.zeros(40000)])
        bnt = 0.5 * np.sum(hz ** 2)
        # Gains come from the analog loop; the discrete loop's noise bandwidth departs by O(BnT).
        # Observed departure ≈ 0.85·BnT (1.8 % at 0.02, 8.4 % at 0.1): bound 2 % + BnT.
        eq(bnt, s['bn'], L2, 'equivalent noise bandwidth of the closed loop', atol=0, rtol=0.02 + s['bn'])
        over = 100 * max(0.0, -np.min(np.deg2rad(err[50:300]))) / np.deg2rad(s['step']) if s['step'] > 0 else 0
        eq(met(1), over, L3, 'overshoot recomputed from the error trajectory', atol=1e-3, rtol=0)
        return True

    if ctx.id == 'rangedoppler':
        db, dr, dv = range_doppler_reference(s)
        z = p(0, 0, 'z')
        # Same signal model and noise; NumPy FFT2 vs the JS radix-2 FFT: power agrees to ~1e-12 relative,
        # i.e. < 1e-4 dB down to the −60 dB clamp.
        eq(z, db.ravel(), L1, 'numpy 2-D FFT range-Doppler map (scipy Hann windows)', atol=1e-4, rtol=0)
        true(abs(met(0) - s['range']) <= dr / 2 + 6e-4, L2, 'range estimate within half a range bin of the truth')
        true(abs(met(1) - s['velocity']) <= dv / 2 + 6e-4, L2,
             'velocity estimate within half a Doppler bin of the truth')
        return True

    if ctx.id == 'cfar':
        N, G = int(round(s['train'])), int(round(s['guard']))
        pfa, P, alpha = 10 ** s['pfa'], 10 ** (s['snr'] / 10), met(0)
        pfa_quad = integrate.quad(lambda y: stats.gamma.pdf(y, N) * np.exp(-alpha * y / N), 0, np.inf)[0]
        eq(pfa_quad, pfa, L2, 'Pfa of α: E[exp(−αY/N)], Y ~ Gamma(N), by quadrature', atol=0, rtol=1e-6)
        xdb = p(0, 0, 'y')
        x = 10 ** (xdb / 10)
        half = N // 2
        kernel = np.r_[np.ones(half), np.zeros(2 * G + 1), np.ones(half)]
        sums = np.convolve(x, kernel, mode='valid')
        idx = np.arange(half + G, len(x) - half - G)
        thr = alpha * sums / N
        eq(p(0, 1, 'x'), idx, L3, 'cells with a complete training window', atol=0, rtol=0)
        # Profile read back from dB (10^(y/10)): 1e-7 dB ≈ 2e-8 relative; any algorithmic error is ≥ 0.01 dB.
        eq(p(0, 1, 'y'), 10 * np.log10(thr), L3, 'CA-CFAR threshold recomputed with numpy', atol=1e-7, rtol=0)
        expected_hits = idx[x[idx] > thr]
        shown = p(0, 2, 'x') if len(ctx.r['plots'][0]['series']) > 2 else np.array([])
        eq(shown, expected_hits, L3, 'detections = cells above threshold', atol=0, rtol=0)
        tests = 200 * (len(x) - 2 * (half + G))
        true(binomial_ok(met(1), tests, pfa), L2, 'Monte Carlo false-alarm count inside binomial band')
        if s['model'] == 'swerling1':
            pd = integrate.quad(lambda y: stats.gamma.pdf(y, N) * np.exp(-alpha * y / (N * (1 + P))), 0, np.inf)[0]
            eq(met(5), pd, L2, 'displayed Swerling-1 Pd vs quadrature', atol=6e-5, rtol=0)
        else:
            # Test cell 2|a+w|² ~ noncentral χ²(2, 2P); threshold αY/N with Y ~ Gamma(N).
            pd = integrate.quad(lambda y: stats.gamma.pdf(y, N) * stats.ncx2.sf(2 * alpha * y / N, 2, 2 * P),
                                0, np.inf, limit=200)[0]
        true(binomial_ok(met(2), 3000, pd), L2, 'Monte Carlo Pd inside binomial band around the quadrature Pd')
        return True
    return False
