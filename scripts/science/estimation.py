"""Independent benchmarks for the estimation / filter-design group (rls, bilinear, polyphase, lpc, goertzel, roc).

Each check recomputes the displayed observables from the raw inputs exported by the model
(`result['inputs']`) with NumPy/SciPy routines or closed forms. No JavaScript formula is re-typed
as a "reference" except where labelled L3 (independent re-implementation).
check(ctx) returns True when it handled ctx.id.
"""
import numpy as np
from scipy import linalg, signal, stats


def _db(v):
    return 10 * np.log10(np.maximum(v, 1e-30))


def _metric(ctx, i):
    return ctx.r['metrics'][i][1]


def rls(ctx):
    s, inp, eq, true = ctx.s, ctx.r['inputs'], ctx.eq, ctx.true
    L, lam, delta, mu = 4, s['lambda'], s['delta'], s['mu']
    h = np.array(inp['h'])
    X, D = np.array(inp['x']), np.array(inp['d'])
    K, N = X.shape
    Jr, Jl = np.zeros(N), np.zeros(N)
    for k in range(K):
        x, d = X[k], D[k]
        U = np.column_stack([np.concatenate([np.zeros(i), x[:N - i]]) for i in range(L)])
        # Exponentially weighted, regularized least squares solved directly at every n (normal equations):
        # Phi(n) = lambda^(n+1) delta I + sum lambda^(n-i) u u^T. RLS must equal this exactly (Haykin, ch. 10).
        Phi, z, w = delta * np.eye(L), np.zeros(L), np.zeros(L)
        v = np.zeros(L)
        for n in range(N):
            u = U[n]
            e = d[n] - w @ u
            Jr[n] += e * e / K
            Phi = lam * Phi + np.outer(u, u)
            z = lam * z + u * d[n]
            w = np.linalg.solve(Phi, z)
            # LMS: same published update re-coded in Python (L3).
            el = d[n] - v @ u
            Jl[n] += el * el / K
            v = v + mu * el * u
        if k == 0:
            # Recursion vs direct solve: Riccati rounding stays below 1e-9 relative here.
            eq(inp['wRls'], w, ctx.L1, 'RLS weights = numpy.linalg.solve of weighted normal equations', 1e-9, 1e-7)
            eq(inp['wLms'], v, ctx.L3, 'LMS weights (re-coded update)', 1e-12, 1e-9)
        # The measurement noise is independent of x: d - lfilter(h, x) is the noise (sample variance check).
        res = d - signal.lfilter(h, [1.0], x)
        true(abs(np.var(res) / inp['sigma2'] - 1) < 0.35, ctx.L2, f'noise variance of run {k} (400 samples, 5 sigma)')
    # Learning curves in dB, compared in the linear domain.
    eq(10 ** (ctx.p(0, 0) / 10), Jr, ctx.L1, 'RLS learning curve from direct least-squares solutions', 1e-12, 1e-6)
    eq(10 ** (ctx.p(0, 1) / 10), Jl, ctx.L3, 'LMS learning curve (re-coded)', 1e-12, 1e-9)
    rho = inp['rho']
    R = linalg.toeplitz(rho ** np.arange(L))
    eq(inp['sigma2'], h @ R @ h * 10 ** (-s['snr'] / 10), ctx.L2, 'noise power from output SNR h^T R h')
    ev = np.linalg.eigvalsh(R)
    eq(ctx.met(5), ev.max() / ev.min(), ctx.L1, 'eigenvalue spread (numpy eigvalsh)', 5e-3, 0)
    eq(ctx.met(0), _db(Jr[-100:].mean()), ctx.L1, 'RLS final MSE metric', 5e-3, 0)
    eq(ctx.met(1), _db(Jl[-100:].mean()), ctx.L3, 'LMS final MSE metric', 5e-3, 0)
    # Lag-1 correlation of the pooled input matches the AR(1) parameter (8000 samples: std ~0.005).
    rho_hat = np.mean(X[:, 1:] * X[:, :-1]) / np.mean(X * X)
    true(abs(rho_hat - rho) < 0.04, ctx.L2, 'input lag-1 correlation = rho')
    return True


def bilinear(ctx):
    s, inp, eq, true = ctx.s, ctx.r['inputs'], ctx.eq, ctx.true
    fs, N, fc = inp['fs'], int(s['order']), s['fc']
    btype = 'lowpass' if s['type'] == 'lowpass' else 'highpass'
    if s['prewarp'] == 'on':
        z, p, k = signal.butter(N, fc, btype, fs=fs, output='zpk')  # SciPy pre-warps when fs is given
        level = ctx.L1
    else:
        za, pa, ka = signal.butter(N, 2 * np.pi * fc, btype, analog=True, output='zpk')
        z, p, k = signal.bilinear_zpk(za, pa, ka, fs)
        level = ctx.L1
    f = ctx.p(0, 0, 'x')
    _, H = signal.freqz_zpk(z, p, k, worN=f, fs=fs)
    eq(10 ** (ctx.p(0, 0) / 20), np.maximum(np.abs(H), 1e-15), level, 'magnitude response (scipy butter/bilinear_zpk + freqz_zpk)', 1e-12, 1e-9)
    mine = np.array([complex(a, b) for a, b in inp['poles']])
    eq(np.sort_complex(mine).view(float), np.sort_complex(p).view(float), level, 'pole positions (scipy)', 1e-10, 1e-9)
    b_ref, a_ref = signal.zpk2tf(z, p, k)
    # Polynomial coefficients: relative tolerance on the largest coefficient (expansion rounding).
    eq(inp['a'], a_ref, level, 'denominator coefficients', 1e-10 * np.abs(a_ref).max(), 1e-8)
    eq(inp['b'], b_ref, level, 'numerator coefficients', 1e-10 * np.abs(b_ref).max(), 1e-8)
    # Analog target curve: scipy analog Butterworth evaluated with freqs.
    ba = signal.butter(N, 2 * np.pi * fc, btype, analog=True)
    fpos = np.maximum(ctx.p(0, 1, 'x'), 1e-9)
    _, Ha = signal.freqs(*ba, worN=2 * np.pi * fpos)
    eq(10 ** (ctx.p(0, 1) / 20), np.maximum(np.abs(Ha), 1e-15), ctx.L1, 'analog prototype (scipy freqs)', 1e-12, 1e-8)
    # -3 dB frequency: closed form of the frequency warping omega = 2 arctan(Omega / 2 fs).
    f3 = fc if s['prewarp'] == 'on' else fs / np.pi * np.arctan(np.pi * fc / fs)
    eq(ctx.met(1), f3, ctx.L2, '-3 dB frequency, warping closed form', 6e-3, 0)
    _, Hc = signal.freqz_zpk(z, p, k, worN=[fc], fs=fs)
    eq(ctx.met(0), 20 * np.log10(abs(Hc[0])), ctx.L1, '|H(fc)| in dB', 6e-4, 0)
    true((np.abs(p).max() < 1) == (_metric(ctx, 4) in ('Stable',)), ctx.L1, 'stability verdict vs pole radius')
    return True


def polyphase(ctx):
    s, inp, eq, true = ctx.s, ctx.r['inputs'], ctx.eq, ctx.true
    L, M, N = int(s['L']), int(s['M']), int(inp['N'])
    x, h, y = np.array(inp['x']), np.array(inp['h']), np.array(inp['y'])
    window = 'hamming' if s['window'] == 'hamming' else 'blackman'
    eq(h, signal.firwin(N, 2 * inp['fc'], window=window) * L, ctx.L1, 'prototype filter = scipy firwin x L', 1e-13, 1e-10)
    ref = signal.upfirdn(h, x, L, M)
    eq(y, ref, ctx.L1, 'polyphase output = scipy upfirdn (upsample, filter, downsample)', 1e-12, 1e-10)
    _, H = signal.freqz(h, worN=ctx.p(1, 0, 'x'), fs=L * inp['fs'])
    eq(10 ** (ctx.p(1, 0) / 20), np.maximum(np.abs(H), 1e-15), ctx.L1, 'prototype response (scipy freqz)', 1e-12, 1e-8)
    # Multiplications: count of taps k = j mod L (+ i L) meeting an input sample 0 <= (j - k)/L < nx.
    count = 0
    for m in range(len(y)):
        j = m * M
        ks = np.arange(j % L, N, L)
        i = (j - ks) // L
        count += int(np.sum((i >= 0) & (i < len(x))))
    eq(int(_metric(ctx, 3)), count, ctx.L3, 'polyphase multiplication count', 0, 0)
    eq(int(_metric(ctx, 4)), N * ((len(x) - 1) * L + N), ctx.L2, 'direct-form multiplication count', 0, 0)
    eq(ctx.met(1), inp['fs'] * L / M, ctx.L2, 'output rate', 0.05, 0)
    # Displayed output: samples placed at (mM - (N-1)/2) / (L fs) within the input span.
    t = (np.arange(len(y)) * M - (N - 1) / 2) / (L * inp['fs'])
    keep = (t >= 0) & (t <= (len(x) - 1) / inp['fs'])
    eq(ctx.p(0, 1), ref[keep], ctx.L1, 'displayed output (delay compensated)', 1e-12, 1e-10)
    eq(ctx.p(0, 1, 'x'), t[keep], ctx.L2, 'displayed time axis', 1e-12, 1e-10)
    true(count <= len(y) * int(np.ceil(N / L)), ctx.L4, 'at most ceil(N/L) multiplications per output')
    return True


def lpc(ctx):
    s, inp, eq, true = ctx.s, ctx.r['inputs'], ctx.eq, ctx.true
    p, fs = int(s['p']), inp['fs']
    x = np.array(inp['x'])
    n = len(x)
    w = signal.get_window('hamming', n, fftbins=False)
    xw = x * w
    ww = np.sum(w * w)
    r = np.correlate(xw, xw, 'full')[n - 1:n + p] / ww
    eq(inp['r'], r, ctx.L1, 'biased autocorrelation (numpy correlate)', 1e-12, 1e-10)
    pred = linalg.solve_toeplitz(r[:p], r[1:p + 1])
    a = np.concatenate([[1.0], -pred])
    eq(inp['a'], a, ctx.L1, 'AR coefficients = scipy solve_toeplitz', 1e-9, 1e-8)
    # k_m is the last coefficient a_m of the order-m solution (A(z) = 1 + sum a z^-k).
    ks = [-linalg.solve_toeplitz(r[:m], r[1:m + 1])[-1] for m in range(1, p + 1)]
    eq(ctx.p(1, 0), ks, ctx.L1, 'reflection coefficients from order-m Toeplitz solves', 1e-9, 1e-8)
    E = r[0] + a[1:] @ r[1:p + 1]
    eq(inp['E'], E, ctx.L2, 'prediction error power r0 + a.r', 1e-12, 1e-8)
    eq(ctx.met(0), 10 * np.log10(r[0] / E), ctx.L2, 'prediction gain metric', 6e-3, 0)
    f = ctx.p(0, 0, 'x')
    pg = np.abs(np.fft.rfft(xw)) ** 2 / ww
    eq(10 ** (ctx.p(0, 0) / 10), pg, ctx.L1, 'periodogram (numpy rfft)', 1e-12, 1e-8)
    _, Ha = signal.freqz([1.0], a, worN=f, fs=fs)
    eq(10 ** (ctx.p(0, 1) / 10), E * np.abs(Ha) ** 2, ctx.L1, 'AR model spectrum (scipy freqz)', 1e-12, 1e-8)
    _, Ht = signal.freqz([1.0], inp['aTrue'], worN=f, fs=fs)
    eq(10 ** (ctx.p(0, 2) / 10), inp['sigmaE'] * np.abs(Ht) ** 2, ctx.L1, 'reference spectrum (scipy freqz)', 1e-12, 1e-8)
    # Reference model poles: requested radii and frequencies.
    spec = [(0.97, 800), (0.9, 2200)] if s['source'] == 'ar' else \
        [(np.exp(-np.pi * bw / fs), F) for F, bw in [(730, 60), (1090, 90), (2440, 120)]]
    roots = np.roots(inp['aTrue'])
    upper = sorted([z for z in roots if z.imag > 0], key=np.angle)
    eq([abs(z) for z in upper], [rad for rad, _ in spec], ctx.L2, 'reference pole radii (numpy roots)', 1e-9, 1e-9)
    eq([np.angle(z) * fs / (2 * np.pi) for z in upper], [F for _, F in spec], ctx.L2, 'reference pole frequencies', 1e-6, 1e-9)
    stable = np.abs(np.roots(a)).max() < 1 if p > 0 else True
    true(stable == (_metric(ctx, 3) == 'Stable'), ctx.L1, 'stability verdict vs numpy roots of A(z)')
    if s['source'] == 'ar':
        e = signal.lfilter(inp['aTrue'], [1.0], x)[8:]  # whitening by the true A(z): unit-variance excitation
        true(abs(np.var(e) - 1) < 0.2, ctx.L2, 'AR excitation variance (1016 samples, 5 sigma)')
    return True


LOW, HIGH = [697, 770, 852, 941], [1209, 1336, 1477, 1633]
PAD = [['1', '2', '3', 'A'], ['4', '5', '6', 'B'], ['7', '8', '9', 'C'], ['*', '0', '#', 'D']]
KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']


def goertzel(ctx):
    s, inp, eq, true = ctx.s, ctx.r['inputs'], ctx.eq, ctx.true
    x, N, fs = np.array(inp['x']), int(inp['N']), inp['fs']
    P = np.abs(np.fft.fft(x)) ** 2
    bins = np.round(N * np.array(LOW + HIGH) / fs).astype(int)
    eq(inp['bins'], bins, ctx.L2, 'bins k = round(N f / fs)', 0, 0)
    eq(inp['power'], P[bins], ctx.L1, 'Goertzel power = numpy FFT |X[k]|^2', 1e-9, 1e-9)
    eq(10 ** (ctx.p(1, 1) / 10), P[bins], ctx.L1, 'plotted Goertzel powers', 1e-9, 1e-9)
    eq(10 ** (ctx.p(1, 0) / 10), P[:N // 2 + 1], ctx.L1, 'plotted DFT spectrum (numpy FFT)', 1e-9, 1e-9)

    def pick(g):
        o = np.argsort(g)[::-1]
        return o[0], 10 * np.log10(g[o[0]] / g[o[1]])
    lo, mlo = pick(P[bins[:4]])
    hi, mhi = pick(P[bins[4:]])
    expected = PAD[lo][hi] if mlo >= 6 and mhi >= 6 else None
    shown = _metric(ctx, 0)
    true((shown == expected) if expected else shown in ('rejetée', 'rejected'), ctx.L1, 'decision from numpy FFT powers')
    eq([ctx.met(2), ctx.met(3)], [mlo, mhi], ctx.L1, 'group margins', 6e-3, 0)
    idx = KEYS.index(str(s['digit']))
    n = np.arange(N)
    tones = 0.5 * np.sin(2 * np.pi * LOW[idx // 3] * n / fs) + 0.5 * np.sin(2 * np.pi * HIGH[idx % 3] * n / fs)
    res = x - tones
    if s['noise'] == 0:
        eq(res, np.zeros(N), ctx.L2, 'noise-free block = two DTMF tones', 1e-12, 0)
    else:
        # 205 samples: the sample standard deviation is within 5 sigma (~25 %) of the setting.
        true(abs(np.std(res) / s['noise'] - 1) < 0.25, ctx.L2, 'noise standard deviation')
    true(_metric(ctx, 5) == str(s['digit']), ctx.L2, 'transmitted key')
    return True


def roc(ctx):
    s, inp, eq, true = ctx.s, ctx.r['inputs'], ctx.eq, ctx.true
    T0, T1, sig, d = np.array(inp['T0']), np.array(inp['T1']), np.array(inp['signal']), inp['d']
    M = len(T0)
    eq(np.sum(sig ** 2), 10 ** (s['snr'] / 10), ctx.L2, 'signal energy E = 10^(snr/10) sigma^2', 1e-12, 1e-10)
    eq(d, np.sqrt(np.sum(sig ** 2)), ctx.L2, 'd = sqrt(E / sigma^2)', 1e-12, 1e-10)
    for hyp, T in (('h0', T0), ('h1', T1)):
        ex = np.array(inp['examples'][hyp])
        eq(ex @ sig / d, T[:len(ex)], ctx.L2, f'matched-filter statistic from raw trials ({hyp})', 1e-12, 1e-10)
    # Statistical consistency with N(0,1) and N(d,1): 2000 samples, 5-sigma bounds.
    for T, mu in ((T0, 0), (T1, d)):
        true(abs(T.mean() - mu) < 5 / np.sqrt(M), ctx.L2, 'mean of T (5 sigma)')
        true(abs(T.var() - 1) < 5 * np.sqrt(2 / M), ctx.L2, 'variance of T (5 sigma)')
    # Theoretical ROC: scipy.stats.norm.
    fa = ctx.p(0, 0, 'x')
    inner = (fa > 0) & (fa < 1)
    pd = np.where(fa <= 0, 0.0, 1.0)
    pd[inner] = stats.norm.sf(stats.norm.isf(fa[inner]) - d)
    eq(ctx.p(0, 0), pd, ctx.L1, 'theoretical ROC (scipy norm sf/isf)', 1e-9, 1e-7)
    gam = -4 + (d + 8) * np.arange(121) / 120
    eq(ctx.p(0, 1, 'x'), [(T0 > g).mean() for g in gam], ctx.L1, 'empirical P_FA (numpy)', 0, 1e-12)
    eq(ctx.p(0, 1), [(T1 > g).mean() for g in gam], ctx.L1, 'empirical P_D (numpy)', 0, 1e-12)
    pd_th = stats.norm.sf(stats.norm.isf(0.01) - d)
    eq(ctx.met(1), pd_th, ctx.L1, 'theoretical P_D at P_FA = 0.01', 6e-5, 0)
    g01 = np.sort(T0)[M - M // 100 - 1]
    pd_mc = (T1 > g01).mean()
    eq(ctx.met(2), pd_mc, ctx.L1, 'Monte Carlo P_D at P_FA = 0.01', 6e-5, 0)
    # Threshold-quantile and binomial errors: 5 sigma binomial + slope x quantile error.
    tol = 5 * np.sqrt(max(pd_th * (1 - pd_th), 1e-4) / M) + 0.03
    true(abs(pd_mc - pd_th) < tol, ctx.L2, 'Monte Carlo P_D vs theory (statistical bound)')
    auc_th = stats.norm.cdf(d / np.sqrt(2))
    eq(ctx.met(3), auc_th, ctx.L1, 'theoretical AUC = Phi(d / sqrt 2)', 6e-5, 0)
    u = stats.mannwhitneyu(T1, T0).statistic / (M * M)
    eq(ctx.met(4), u, ctx.L1, 'Monte Carlo AUC = scipy Mann-Whitney U / M^2', 6e-5, 0)
    true(abs(u - auc_th) < 0.03, ctx.L2, 'Monte Carlo AUC vs theory (statistical bound)')
    true(np.all(ctx.p(0, 0) >= fa - 1e-12), ctx.L4, 'theoretical ROC above the chance diagonal', over=fa)
    width, start = 0.25, -4
    bins = int(np.ceil((d + 8) / width))
    edges = start + width * np.arange(bins + 1)
    for j, T in ((0, T0), (1, T1)):
        counts = np.array([np.sum((T >= edges[b]) & (T < edges[b] + width)) for b in range(bins)])
        eq(ctx.p(1, j), counts / (M * width), ctx.L1, 'histogram density (numpy)', 1e-12, 1e-10)
    centres = start + (np.arange(bins) + 0.5) * width
    eq(ctx.p(1, 2), stats.norm.pdf(centres), ctx.L1, 'H0 density (scipy norm pdf)', 1e-12, 1e-9)
    eq(ctx.p(1, 3), stats.norm.pdf(centres - d), ctx.L1, 'H1 density (scipy norm pdf)', 1e-12, 1e-9)
    return True


HANDLERS = {'rls': rls, 'bilinear': bilinear, 'polyphase': polyphase, 'lpc': lpc, 'goertzel': goertzel, 'roc': roc}


def check(ctx):
    handler = HANDLERS.get(ctx.id)
    return bool(handler and handler(ctx))
