"""Independent numerical benchmark of every experiment's displayed observables.

Run from the project root:  python3 scripts/validate-science.py [--check]
  --check  verify only; do not rewrite public/signal/validation.json (used in CI).

Each comparison is tagged with an evidence level, from strongest to weakest:
  L1  external-library      NumPy/SciPy routine computing the quantity from the inputs
  L2  analytic-independent  closed form, quadrature or theory reached by a different
                            computational path than the JavaScript implementation
  L3  reimplementation      the same published algorithm re-coded in Python: detects
                            coding errors, not modelling errors
  L4  property              invariant only (energy, symmetry, uniqueness, bounds)
Where possible, inputs are regenerated in Python instead of being read back from
the plotted JavaScript data, so a wrong input cannot validate itself.

This is numerical verification, not experimental validation, external peer
review or certification.
"""
import json
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import scipy
from scipy import constants, integrate, linalg, signal, special, stats
import pywt

L1, L2, L3, L4 = 'L1-external-library', 'L2-analytic-independent', 'L3-reimplementation', 'L4-property'
LEVELS = (L1, L2, L3, L4)

checks = {}
if __name__ == '__main__':  # importable without running (scripts/tests/test_validators.py)
    data = json.loads(subprocess.check_output(['node', 'scripts/export-models.mjs']))
    fixtures = data.pop('_noise')
    fields = data.pop('_fields')
sys.path.insert(0, str(Path(__file__).parent))
from science import comms, estimation  # noqa: E402  experiment groups added for 1.0.0
GROUPS = (comms, estimation)


def compare(case, actual, expected, atol, rtol, level, what):
    dtype = complex if np.iscomplexobj(actual) or np.iscomplexobj(expected) else float
    a, b = np.asarray(actual, dtype=dtype), np.asarray(expected, dtype=dtype)
    if a.shape != b.shape:
        raise AssertionError(f'{case} [{what}]: shapes {a.shape} vs {b.shape}')
    if a.size == 0:  # np.allclose([], []) is True: an empty output must never pass a comparison
        raise AssertionError(f'{case} [{what}]: empty comparison')
    err = float(np.max(np.abs(a - b)))
    if not np.allclose(a, b, atol=atol, rtol=rtol):
        raise AssertionError(f'{case} [{what}]: max error {err:.6g}, tolerance {atol:g} + {rtol:g} relative')
    checks.setdefault(case, []).append(
        {'what': what, 'level': level, 'max_abs_error': err, 'atol': atol, 'rtol': rtol, 'points': int(a.size)})


def amp(x):
    """One-sided amplitude spectrum: |rfft|/N, doubled except DC and Nyquist."""
    y = np.abs(np.fft.rfft(x)) / len(x)
    y[1:-1] *= 2
    return y


def t(n, fs):
    return np.arange(n) / fs


def sin(f, tt):
    return np.sin(2 * np.pi * f * tt)


def cos(f, tt):
    return np.cos(2 * np.pi * f * tt)


def met(r, n):
    """Leading number of a displayed metric, e.g. '-90.00°' or '12.5 Hz'."""
    import re
    return float(re.match(r'\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?', str(r['metrics'][n][1]), re.I).group(0))


def js_noise(seed, n):
    """First n draws of the seeded generator of core/dsp.js, regenerated in Python (not read from the export)."""
    g = comms.JsGaussian(seed)
    return np.array([g() for _ in range(n)])


def qfunc(x):
    return 0.5 * special.erfc(x / np.sqrt(2))


def check(case, s, r):
    id = case.split('__')[0]

    def p(i=0, j=0, k='y'):
        return np.array([q[k] for q in r['plots'][i]['series'][j]['data']], dtype=float)

    def eq(a, b, level, what, atol=1e-8, rtol=1e-8):
        compare(case, a, b, atol, rtol, level, what)

    def true(cond, level, what, over=None):
        # `over`: the elements a quantified property ranges over; all() of nothing is vacuously true.
        if over is not None and len(over) == 0:
            raise AssertionError(f'{case} [{what}]: property over an empty set')
        if not cond:
            raise AssertionError(f'{case} [{what}]: property violated')
        checks.setdefault(case, []).append({'what': what, 'level': level, 'max_abs_error': 0.0, 'atol': 0,
                                            'rtol': 0, 'points': 1})

    if id == 'fourier':
        x = sin(s['f1'], t(s['n'], 1024)) + s['amp'] * sin(s['f2'], t(s['n'], 1024))
        eq(p(), x[:len(p())], L2, 'time signal')
        eq(p(1), amp(x)[:len(p(1))], L1, 'numpy rfft amplitude')
    elif id == 'sampling':
        f = ((s['f'] + s['fs'] / 2) % s['fs']) - s['fs'] / 2
        eq(p(0, 1), sin(f, p(0, 1, 'x')), L2, 'alias sinusoid')
        eq(p(0, 2), sin(s['f'], p(0, 2, 'x')), L2, 'samples')
        eq(sin(f, np.arange(40) / s['fs']), sin(s['f'], np.arange(40) / s['fs']), L2, 'alias indistinguishable at samples', 1e-9)
    elif id == 'filters':
        a = np.exp(-2 * np.pi * s['fc'] / 1000)
        x = sin(5, t(1000, 1000)) + s['noise'] * sin(80, t(1000, 1000))
        y = signal.lfilter([1 - a], [1, -a], x)
        eq(p(0, 1), (y if s['mode'] == 'lp' else x - y)[:500], L1, 'scipy lfilter output')
        _, h = signal.freqz([1 - a], [1, -a], worN=p(1, 0, 'x'), fs=1000)
        eq(p(1), 20 * np.log10(np.maximum(1e-4, np.abs(h if s['mode'] == 'lp' else 1 - h))), L1, 'scipy freqz')
    elif id == 'convolution':
        x = ((np.arange(20) >= 5) & (np.arange(20) <= 12)).astype(float)
        eq(p(1), np.convolve(x, np.ones(s['len']) / s['len']), L1, 'numpy convolve')
    elif id == 'modulation':
        tt = t(2048, 2048)
        x = ((1 + s['index'] * sin(s['fm'], tt)) * cos(s['fc'], tt) if s['mode'] == 'AM'
             else np.cos(2 * np.pi * s['fc'] * tt + s['index'] * sin(s['fm'], tt)))
        eq(p(1), amp(x)[:len(p(1))], L1, 'numpy rfft amplitude')
        if s['mode'] == 'FM':
            for n in range(4):
                eq(p(1)[s['fc'] + n * s['fm']], abs(special.jv(n, s['index'])), L2, f'Bessel J{n} sideband')
        else:
            eq([p(1)[s['fc']], p(1)[s['fc'] + s['fm']]], [1, s['index'] / 2], L2, 'AM carrier and sideband')
    elif id == 'qam':
        pts = p(0, 1, 'x') + 1j * p(0, 1)
        rx = p(0, 0, 'x') + 1j * p()
        M = int(s['order'])
        eq(np.mean(np.abs(pts) ** 2), 1, L4, 'unit mean energy')
        nearest = np.argmin(abs(rx[:, None] - pts[None, :]), axis=1)
        ser = np.mean(nearest != np.arange(len(rx)) % len(pts))
        eq(met(r, 2), 100 * ser, L3, 'nearest-neighbour SER', .0051, 0)
        L = np.sqrt(M)
        pe = 2 * (1 - 1 / L) * qfunc(np.sqrt(3 * 10 ** (s['snr'] / 10) / (M - 1)))
        theory = 1 - (1 - pe) ** 2
        sigma = np.sqrt(max(theory * (1 - theory), 1 / len(rx)) / len(rx))
        true(abs(ser - theory) <= 4 * sigma + 1 / len(rx), L2, f'SER within 4σ of square M-QAM theory ({theory:.3g})')
    elif id == 'sine':
        eq(p(), s['a'] * np.sin(2 * np.pi * s['f'] * p(0, 0, 'x') + np.deg2rad(s['phase'])), L3, 'waveform')
        # Independent path: integrate the harmonic oscillator x'' = −ω²x from the initial state.
        w, ph, tt = 2 * np.pi * s['f'], np.deg2rad(s['phase']), p(0, 0, 'x')
        ode = integrate.solve_ivp(lambda _, z: [z[1], -w * w * z[0]], (0, tt[-1]),
                                  [s['a'] * np.sin(ph), s['a'] * w * np.cos(ph)], t_eval=tt, rtol=1e-11, atol=1e-12)
        eq(p(), ode.y[0], L2, 'solve_ivp of the harmonic oscillator', 1e-6 * max(1, s['a']), 0)
    elif id == 'phasor':
        eq([p(0, 2, 'x')[0], p(0, 2)[0]], [s['a'] * np.cos(np.deg2rad(s['phase'])), s['a'] * np.sin(np.deg2rad(s['phase']))], L3, 'phasor')
        # Independent path: rotation generated by the matrix exponential of the generator J.
        rot = linalg.expm(np.deg2rad(s['phase']) * np.array([[0, -1], [1, 0]])) @ np.array([s['a'], 0])
        eq([p(0, 2, 'x')[0], p(0, 2)[0]], rot, L1, 'scipy.linalg.expm rotation')
    elif id == 'energy':
        n = round(1000 * s['length'])
        x = s['a'] * sin(5, t(n, 1000))
        eq(p(), np.cumsum(x ** 2) / 1000, L3, 'cumulative energy')
        T = n / 1000
        exact = integrate.quad(lambda u: (s['a'] * np.sin(2 * np.pi * 5 * u)) ** 2, 0, T, limit=200)[0]
        eq(p()[-1], exact, L2, 'Riemann sum vs integral', 2e-3 * s['a'] ** 2, 0)
    elif id == 'series':
        n = 2 * np.arange(s['n']) + 1
        coeffs = [2 * integrate.quad(lambda u: np.sign(np.sin(2 * np.pi * u)) * np.sin(2 * np.pi * k * u), 0, 1,
                                     limit=200, points=[.5])[0] for k in n]
        eq(p(1), coeffs, L2, 'Fourier coefficients by quadrature', 1e-7)
        eq(p(0, 1), np.sum(4 / np.pi / n[:, None] * np.sin(2 * np.pi * s['f'] * n[:, None] * p(0, 1, 'x')), axis=0), L3, 'partial sum')
    elif id == 'window':
        w = signal.get_window({'rect': 'boxcar', 'hann': 'hann', 'hamming': 'hamming'}[s['type']], 256)
        eq(p(), w, L1, 'scipy periodic window')
        eq(p(1), 20 * np.log10(np.maximum(1e-6, amp(w * sin(s['f'], t(256, 256))) / w.mean())), L1, 'windowed spectrum', 1e-6)
    elif id == 'quantization':
        q = 2 / (2 ** s['bits'] - 1)
        x = s['a'] * sin(5, t(256, 256))
        expected = -1 + q * np.floor((x + 1) / q + .5)
        eq(p(0, 1), expected, L3, 'quantized levels')
        # Independent path: exhaustive nearest-level search over the 2^b levels −1 + kΔ; exact ties
        # (e.g. x = 0 with an even number of levels) go to the higher level (round half up).
        lv = -1 + q * np.arange(2 ** s['bits'])
        dist = np.abs(x[:, None] - lv[None, :])
        nearest = lv[np.max(np.where(dist <= dist.min(axis=1, keepdims=True) + 1e-12, np.arange(lv.size), -1), axis=1)]
        eq(p(0, 1), nearest, L2, 'exhaustive nearest-level search', 1e-12, 0)
        eq(p(0, 0), x, L2, 'input regenerated in Python')
        eq(p(1), nearest - x, L2, 'quantization error = level − input', 1e-12, 0)
        eq(met(r, 2), 10 * np.log10(np.sum(x * x) / np.sum((nearest - x) ** 2)), L2, 'measured SNR', .0051, 0)
        true(np.all(np.abs(p(1)) <= q / 2 + 1e-12), L4, '|e| <= Δ/2', over=p(1))
    elif id == 'fir':
        h = signal.firwin(s['n'], s['fc'], fs=512, window='hamming')
        eq(p(), h, L1, 'scipy firwin')
        eq(p(1), np.abs(signal.freqz(h, worN=p(1, 0, 'x'), fs=512)[1]), L1, 'scipy freqz')
    elif id == 'correlation':
        i = np.arange(64)
        x = np.exp(-(((i - 12 - s['delay']) / s['width']) ** 2))
        y = np.exp(-(((i - 12) / s['width']) ** 2))
        eq(p(1), signal.correlate(x, y, mode='full'), L1, 'scipy correlate')
        eq(p(1, 0, 'x'), signal.correlation_lags(64, 64), L1, 'scipy lags')
        eq(met(r, 1), s['delay'], L2, 'estimated delay = true delay')
    elif id == 'polezero':
        phi = np.deg2rad(s['angle'])
        z, pole = s['rz'] * np.exp(1j * phi), s['rp'] * np.exp(1j * phi)
        f = p(1, 0, 'x')
        w = 2 * np.pi * f / 1000
        if s['pair'] == 'conjugate':
            b, a = np.real(np.poly([z, np.conj(z)])), np.real(np.poly([pole, np.conj(pole)]))
        else:
            b, a = [1, -z], [1, -pole]
        eq(p(1), np.abs(signal.freqz(b, a, worN=w)[1]), L1, 'scipy freqz')
        stable = bool(np.all(np.abs(np.roots(a)) < 1)) if s['rp'] > 0 else True
        true((r['metrics'][2][1] == 'Stable') == stable, L1, 'stability from numpy roots')
    elif id == 'noise':
        x = sin(s['f'], t(512, 512))
        noise = p() - x
        eq(met(r, 0), 10 * np.log10(np.mean(x * x) / np.mean(noise * noise)), L3, 'measured SNR', .0051, 0)
        eq(p(1), amp(p()), L1, 'numpy rfft amplitude')
    elif id == 'ofdm':
        tt = np.arange(256) / 256 / s['df']
        carriers = np.stack([cos((k + 1) * s['df'], tt) for k in range(s['n'])])
        eq(np.stack([p(0, i) for i in range(s['n'])]), carriers, L3, 'carriers')
        eq(carriers @ carriers.T / 256, np.eye(s['n']) * .5, L4, 'orthogonality Gram matrix')
        eq(p(1), amp(carriers.sum(axis=0))[:len(p(1))], L1, 'numpy rfft amplitude')
    elif id == 'doppler':
        fd = 2 * s['v'] * s['fc'] * 1e9 / constants.c
        eq(p(), cos(fd, p(0, 0, 'x')), L3, 'I component')
        eq(p(0, 1), sin(fd, p(0, 1, 'x')), L3, 'Q component')
        # Independent path: exact round-trip delay to a target closing at v, solved from geometry:
        # c·τ(t) = 2(r0 − v(t − τ/2))  ⇒  τ(t) = 2(r0 − v t)/(c − v); echo phase 2π fc (τ(0) − τ(t)).
        # The displayed f_D = 2 v fc / c is the first-order term; relative difference v/c (< 1e-6).
        fc, v, tt = s['fc'] * 1e9, s['v'], p(0, 0, 'x')
        tau = lambda u: 2 * (100 - v * u) / (constants.c - v)
        phase = 2 * np.pi * fc * (tau(0) - tau(tt))
        eq(p(), np.cos(phase), L2, 'echo phase from exact round-trip delay', 2 * np.pi * fd * tt[-1] * v / constants.c + 1e-9, 0)
    elif id == 'standard':
        ph = 2 * np.pi * s['f'] * t(512, 512)
        ref = {'square': signal.square(ph), 'triangle': signal.sawtooth(ph, width=.5),
               'saw': signal.sawtooth(ph, width=1)}[s['kind']]
        cycles = s['f'] * np.arange(512) / 512
        edge = np.isclose(cycles, np.round(cycles), atol=1e-9) | np.isclose(cycles + .5, np.round(cycles + .5), atol=1e-9)
        # SciPy works in radians, so the exact discontinuity samples depend on rounding: compare elsewhere,
        # then check the left-closed convention (value at u = 0 and u = 0.5) analytically.
        eq(p()[~edge], ref[~edge], L1, 'scipy square/sawtooth away from discontinuities', 1e-6)
        u = np.round(cycles[edge] % 1, 9) % 1
        at_edge = {'square': np.where(u < .5, 1, -1), 'triangle': 1 - 4 * np.abs(u - .5), 'saw': 2 * u - 1}[s['kind']]
        eq(p()[edge], at_edge, L2, 'value at discontinuity samples (left-closed convention)', 1e-9)
        eq(p(1), amp(p()), L1, 'numpy rfft amplitude')
    elif id == 'step':
        n = p(0, 0, 'x')
        eq(p(), s['amp'] * (n >= s['delay']), L3, 'step')
        eq(p(1), s['amp'] * (n == s['delay']), L3, 'impulse')
        imp = s['amp'] * signal.unit_impulse(len(n), int(s['delay']))
        eq(p(1), imp, L1, 'scipy unit_impulse')
        eq(p(), signal.lfilter([1], [1, -1], imp), L1, 'step = accumulator (scipy lfilter) of the impulse')
        eq(met(r, 1), np.sum(imp), L2, 'Σδ = sum of the impulse')
    elif id == 'symmetry':
        x = p()
        eq(p(0, 1), (x + x[::-1]) / 2, L2, 'even part from definition')
        eq(p(0, 2), (x - x[::-1]) / 2, L2, 'odd part from definition')
    elif id == 'exponential':
        tt = p(0, 0, 'x')
        eq(p(), np.exp(-tt / s['tau']) * cos(s['f'], tt), L3, 'waveform')
        eq(p(0, 1), np.exp(-tt / s['tau']), L3, 'envelope')
        # Independent path: the damped oscillator x'' + (2/τ)x' + (ω² + 1/τ²)x = 0, x(0)=1, x'(0)=−1/τ.
        w, k = 2 * np.pi * s['f'], 1 / s['tau']
        ode = integrate.solve_ivp(lambda _, z: [z[1], -2 * k * z[1] - (w * w + k * k) * z[0]], (0, tt[-1]),
                                  [1, -k], t_eval=tt, rtol=1e-11, atol=1e-12)
        eq(p(), ode.y[0], L2, 'solve_ivp of the damped oscillator', 1e-6, 0)
        env = integrate.solve_ivp(lambda _, y: -k * y, (0, tt[-1]), [1], t_eval=tt, rtol=1e-11, atol=1e-12)
        eq(p(0, 1), env.y[0], L2, 'solve_ivp of the first-order decay', 1e-7, 0)
    elif id == 'complexmix':
        tt = p(0, 0, 'x')
        eq(p(), 2 * np.sin(2 * np.pi * s['f'] * tt) * np.cos(np.pi * s['df'] * tt), L2, 'product-form identity')
    elif id == 'ctft':
        f = p(1, 0, 'x')
        X = [integrate.quad(lambda u: np.cos(2 * np.pi * v * u), -s['T'] / 2, s['T'] / 2, limit=200)[0] for v in f]
        eq(p(1), X, L2, 'Fourier integral by quadrature', 1e-9)
    elif id == 'stft':
        N = s['n']
        H = N // 4
        tt = t(512, 512)
        x = np.sin(2 * np.pi * (s['f0'] * tt + (s['f1'] - s['f0']) * tt ** 2 / 2))
        eq(p(), x, L2, 'chirp input')
        f, _, Z = signal.stft(x, fs=512, window='hann', nperseg=N, noverlap=N - H, boundary=None, padded=False)
        magnitude = np.abs(Z)
        magnitude[1:-1] *= 2
        eq(p(1, 0, 'z'), 20 * np.log10(np.maximum(1e-4, magnitude.T.ravel())), L1, 'scipy stft (periodic Hann)', 1e-7)
    elif id == 'epicycles':
        q = np.deg2rad(s['phase'])
        z = np.exp(1j * q) + s['a'] * np.exp(-3j * q)
        eq([p(0, 2, 'x')[0], p(0, 2)[0]], [z.real, z.imag], L3, 'vector tip')
        # Independent path: the whole trajectory is the inverse DFT (N = 360, one sample per degree)
        # of a spectrum with lines at harmonics +1 (amplitude 1) and −3 (amplitude a).
        N = 360
        Z = np.zeros(N, complex)
        Z[1], Z[N - 3] = 1, s['a']
        path = np.append(N * np.fft.ifft(Z), N * np.fft.ifft(Z)[0])
        eq(p(0, 0, 'x') + 1j * p(0, 0), path, L1, 'numpy ifft of the two-line spectrum (trajectory)', 1e-12, 0)
        m = int(round(s['phase'])) % N
        tip = path[m]
        eq(p(0, 1, 'x') + 1j * p(0, 1), [0, np.exp(1j * q), tip], L1, 'arms from the ifft trajectory', 1e-12, 0)
    elif id == 'dft':
        x = cos(s['f'], t(64, 64))
        z = np.fft.fft(x)[s['bin']]
        eq([met(r, 0), met(r, 1)], [z.real, z.imag], L1, 'numpy fft bin', .0051, 0)
        eq(p(1), amp(x), L1, 'numpy rfft amplitude')
    elif id == 'zeropad':
        x = sin(40, t(128, 512)) + sin(40 + s['df'], t(128, 512))
        z = np.pad(x, (0, s['n'] - 128))
        eq(p(), amp(z)[:len(p())] * s['n'] / 128, L1, 'numpy rfft of zero-padded block')
    elif id == 'pcm':
        levels = 2 ** s['bits'] - 1
        q = int(np.floor((s['value'] + 1) * levels / 2 + .5))
        eq(p(), [int(c) for c in np.binary_repr(q, s['bits'])], L1, 'numpy binary_repr')
        eq(met(r, 2), -1 + 2 * q / levels, L3, 'reconstructed level', .000051, 0)
    elif id == 'reconstruct':
        k = np.arange(len(p(0, 2)))
        eq(p(0, 1), np.sinc(s['fs'] * p(0, 1, 'x')[:, None] - k) @ sin(s['f'], k / s['fs']), L3, 'truncated sinc sum')
        # Independent path: band-limited inverse DTFT by quadrature,
        # x̂(t) = (2/fs) ∫₀^{fs/2} Σₖ x[k] cos(2πf (t − k/fs)) df   (since sinc(fs t − k) is that integral).
        tt, xk = p(0, 1, 'x'), sin(s['f'], k / s['fs'])
        integral = integrate.quad_vec(lambda f: np.cos(2 * np.pi * f * (tt[:, None] - k / s['fs'])) @ xk,
                                      0, s['fs'] / 2, epsabs=1e-12, epsrel=1e-12)[0]
        eq(p(0, 1), 2 / s['fs'] * integral, L2, 'inverse DTFT over the band by quadrature', 1e-9, 0)
        eq(p(0, 2), xk, L2, 'samples regenerated in Python')
        eq(met(r, 1), np.sqrt(np.mean((sin(s['f'], tt) - 2 / s['fs'] * integral) ** 2)), L2, 'RMSE vs the true sinusoid', .00051, 0)
    elif id == 'upsample':
        L = s['L']
        x = sin(s['f'], t(128, 128))
        y = np.zeros(128 * L)
        y[::L] = x
        eq(p(), y[:len(p())], L3, 'zero insertion')
        eq(p(1), amp(y), L1, 'numpy rfft amplitude')
    elif id == 'decimation':
        M = s['M']
        x = sin(8, t(512, 512)) + .7 * sin(100, t(512, 512))
        xf = signal.lfilter(signal.firwin(63, .4 * 512 / M, fs=512), [1], x) if s['filter'] == 'on' else x
        y = xf[::M]
        eq(p(), y, L1, 'scipy firwin + lfilter, then downsample')
        eq(p(1), amp(y), L1, 'numpy rfft amplitude')
    elif id in ('bandpass', 'notch'):
        w = 2 * np.pi * s['fc']
        q = s['q']
        b = [w / q, 0] if id == 'bandpass' else [1, 0, w * w]
        eq(p(), np.abs(signal.freqs(b, [1, w / q, w * w], worN=2 * np.pi * p(0, 0, 'x'))[1]), L1, 'scipy freqs')
    elif id == 'butterworth':
        b, a = signal.butter(s['n'], 2 * np.pi * s['fc'], analog=True)
        eq(p(), np.abs(signal.freqs(b, a, worN=2 * np.pi * p(0, 0, 'x'))[1]), L1, 'scipy butter + freqs')
    elif id == 'chebyshev':
        b, a = signal.cheby1(s['n'], s['ripple'], 1, analog=True)
        eq(p(), np.abs(signal.freqs(b, a, worN=p(0, 0, 'x'))[1]), L1, 'scipy cheby1 + freqs')
    elif id == 'adaptive':
        x = sin(.13, np.arange(100))
        w = s['gain'] * (1 - np.cumprod(1 - s['mu'] * x * x))
        eq(p(), w, L2, 'closed-form error recursion', 1e-8, 1e-8)
        converged = abs(s['gain'] - w[-1]) / s['gain'] < 1
        true((r['metrics'][4][1] in ('Converge', 'Converges')) == converged, L2, 'convergence verdict')
        x2 = x * x
        eq(met(r, 3), 2 / x2.mean(), L2, 'mean-convergence bound 2/E[x^2]', .0006, 0)
    elif id == 'movingavg':
        eq(p(), signal.lfilter(np.ones(s['N']) / s['N'], [1], p(0, 1)), L1, 'scipy lfilter (JS noise as input fixture)')
    elif id == 'stepresponse':
        wn = s['wn']
        _, y = signal.step(([wn ** 2], [1, 2 * s['zeta'] * wn, wn ** 2]), T=p(0, 0, 'x'))
        eq(p(), y, L1, 'scipy step')
    elif id == 'stability':
        eq(p(), signal.lfilter([1], [1, -s['a']], np.r_[1., np.zeros(39)]), L1, 'scipy lfilter impulse response')
    elif id == 'invariance':
        x = ((np.arange(30) >= 5) & (np.arange(30) < 12)).astype(float)
        h = np.ones(s['L']) / s['L']
        shifted_out = np.r_[np.zeros(s['k']), np.convolve(x, h)]
        eq(p(), np.convolve(np.r_[np.zeros(s['k']), x], h), L1, 'T(shifted input), numpy convolve')
        eq(p(0, 1), shifted_out, L1, 'shifted T(input), numpy convolve')
    elif id == 'superposition':
        tt = t(512, 512)
        x, y = sin(3, tt), cos(5, tt)
        T = (lambda v: 2 * v) if s['kind'] == 'linear' else (lambda v: v * v)
        u, v = T(s['a'] * x + s['b'] * y), s['a'] * T(x) + s['b'] * T(y)
        eq(p(), u, L3, 'response to the sum')
        eq(p(0, 1), v, L3, 'sum of responses')
        eq(met(r, 0), np.sqrt(np.mean((u - v) ** 2)), L3, 'RMSE', 6e-5, 0)
        if s['kind'] == 'linear':
            eq(u, v, L2, 'superposition holds for a linear map')
        elif s['a'] * s['b'] != 0:
            true(np.sqrt(np.mean((u - v) ** 2)) > 1e-3, L2, 'squaring violates superposition')
    elif id == 'laplace':
        eq(p(1), [integrate.quad(lambda u: np.exp(-(q + s['a']) * u), 0, np.inf)[0] for q in p(1, 0, 'x')], L2, 'Laplace integral by quadrature')
    elif id == 'ztransform':
        ratio = s['a'] / s['radius']
        eq(p(), np.cumsum(ratio ** np.arange(30)), L3, 'partial sums')
        eq(met(r, 0), 1 / (1 - ratio), L2, 'closed-form limit', 6e-6, 0)
        true(abs(p()[-1] - 1 / (1 - ratio)) <= ratio ** 30 / (1 - ratio) + 1e-12, L2, 'geometric tail bound')
    elif id == 'haar':
        x = sin(s['f'], t(64, 64)) + s['edge'] * (np.arange(64) >= 32)
        a, b = p(), p(1)
        ca, cd = pywt.dwt(x, 'haar')
        eq(a, ca, L1, 'PyWavelets dwt approximation', 1e-12)
        eq(b, cd, L1, 'PyWavelets dwt detail', 1e-12)
        recon = np.empty(64)
        recon[::2] = (a + b) / np.sqrt(2)
        recon[1::2] = (a - b) / np.sqrt(2)
        eq(recon, x, L4, 'perfect reconstruction')
        eq(np.sum(a * a + b * b), np.sum(x * x), L4, 'energy preservation (Parseval)')
    elif id == 'hilbert':
        tt = t(512, 512)
        x = s['a'] * (1 + .5 * cos(3, tt) if s['kind'] == 'am' else 1) * cos(s['f'], tt)
        z = signal.hilbert(x)
        eq(p(), x, L2, 'input regenerated in Python')
        eq(p(0, 1), z.imag, L1, 'scipy hilbert quadrature', 1e-9)
        eq(p(0, 2), np.abs(z), L1, 'scipy hilbert envelope', 1e-9)
        eq(met(r, 0), -90, L2, 'H{cos} lags by 90 degrees', .0051, 0)
        if s['kind'] == 'cos':
            eq(p(0, 1), s['a'] * sin(s['f'], tt), L2, 'H{cos} = sin', 1e-9)
    elif id == 'pm':
        tt = p(0, 0, 'x')
        eq(p(), np.cos(2 * np.pi * 80 * tt + s['index'] * cos(s['fm'], tt)), L3, 'waveform')
        eq(p(1), amp(p()), L1, 'numpy rfft amplitude')
        eq(p(1)[80], abs(special.jv(0, s['index'])), L2, 'carrier = |J0(beta)|')
    elif id == 'dsb':
        y = p(1)
        expected = np.zeros_like(y)
        expected[80 - s['fm']] = expected[80 + s['fm']] = s['index'] / 2
        eq(y, expected, L2, 'two sidebands of amplitude a/2, no carrier')
    elif id == 'ssb':
        tt = t(1024, 1024)
        msg = s['index'] * cos(s['fm'], tt)
        sign = -1 if s['side'] == 'usb' else 1
        x = msg * cos(80, tt) + sign * signal.hilbert(msg).imag * sin(80, tt)
        eq(p(), x, L1, 'phasing method with scipy hilbert', 1e-9)
        expected = np.zeros(513)
        expected[80 + (s['fm'] if s['side'] == 'usb' else -s['fm'])] = s['index']
        eq(p(1), expected, L2, 'single line at fc ± fm', 1e-9)
    elif id == 'envelope':
        tt = t(1024, 1024)
        x = (1 + s['index'] * cos(s['fm'], tt)) * cos(80, tt)
        eq(p(), x, L2, 'AM input regenerated in Python')
        eq(p(0, 1), 1 + s['index'] * cos(s['fm'], tt), L2, 'expected message envelope')
        if s['detector'] == 'hilbert':
            eq(p(0, 2), np.abs(signal.hilbert(x)), L1, 'scipy hilbert envelope', 1e-9)
            eq(p(0, 2), np.abs(1 + s['index'] * cos(s['fm'], tt)), L2, 'Bedrosian: |1 + mu cos|', 1e-9)
        else:
            decay, v, out = np.exp(-1 / (1024 * s['tau'] * 1e-3)), 0.0, []
            for sample in x:
                v = max(sample, v * decay)
                out.append(v)
            eq(p(0, 2), out, L3, 'ideal diode-RC peak detector')
            true(np.all(np.array(out) >= x - 1e-12), L4, 'detector output >= input', over=out)
    elif id in ('ask', 'fsk', 'bpsk'):
        bits = p(0, 1)
        tt = p(0, 0, 'x')
        f = np.where(bits == 1, 18, 8)
        expected = (bits * cos(10, tt) if id == 'ask' else np.cos(2 * np.pi * f * tt) if id == 'fsk'
                    else (2 * bits - 1) * cos(10, tt))
        eq(p(), expected, L3, 'waveform')
        pattern = [1, 0, 1, 1, 0, 0, 1, 0]
        sym = 512 // s['rate']
        x = p()
        decided = []
        for k in range(s['rate'] * s['length']):
            seg, ts = x[k * sym:(k + 1) * sym], tt[k * sym:(k + 1) * sym]
            if id == 'fsk':
                decided.append(int(abs(seg @ cos(18, ts)) > abs(seg @ cos(8, ts))))
            elif id == 'ask':
                decided.append(int(seg @ cos(10, ts) > sym / 4))
            else:
                decided.append(int(seg @ cos(10, ts) > 0))
        eq(decided, [pattern[k % 8] for k in range(len(decided))], L2, 'coherent demodulation recovers bits')
    elif id == 'qam256':
        x, y = p(0, 0, 'x'), p()
        i = np.arange(256)
        eq(x + 1j * y, ((2 * (i % 16) - 15) + 1j * (2 * (i // 16) - 15)) / np.sqrt(170), L2, 'square grid closed form')
        eq(np.mean(x * x + y * y), 1, L4, 'unit mean energy')
        sigma2 = 0.5 / 10 ** (s['snr'] / 10)
        nx, ny = p(0, 1, 'x'), p(0, 1)
        res = np.concatenate([nx - x[np.arange(len(nx)) % 256], ny - y[np.arange(len(ny)) % 256]])
        # Sample variance of 2·2048 Gaussian residuals: relative std √(2/4096) ≈ 2.2 %; 5σ band.
        eq(np.var(res), sigma2, L2, 'noise variance per dimension (chi-square 5σ band)', 0, 5 * np.sqrt(2 / len(res)))
        es = 10 ** (s['snr'] / 10)
        qq = 0.5 * special.erfc(np.sqrt(3 * es / 255) / np.sqrt(2))
        theory = 1 - (1 - 2 * (1 - 1 / 16) * qq) ** 2
        eq(met(r, 3), theory, L1, 'theoretical SER from scipy.special.erfc', 1e-12, 2e-3)
        n = met(r, 4)
        # Measured SER: binomial standard deviation √(p(1−p)/n); 5σ band plus one-count granularity.
        true(abs(met(r, 2) - theory) <= 5 * np.sqrt(theory * (1 - theory) / n) + 1 / n, L2,
             'measured SER within 5σ binomial band of theory')
    elif id == 'eye':
        b = np.array([1 if (i * 17 + i * i * 3) % 23 < 10 else -1 for i in range(64)])
        x = np.repeat(b, 32)
        a = np.exp(-2 * np.pi * s['bw'] / 256)
        y = signal.lfilter([1 - a], [1, -a], x) + s['noise'] * js_noise(7, len(x))
        eq(np.stack([p(0, i) for i in range(30)]), np.stack([y[(i + 4) * 32:(i + 6) * 32] for i in range(30)]), L1,
           'scipy lfilter traces + regenerated noise', 1e-12, 0)
    elif id == 'hamming':
        H = np.array([[1, 0, 1, 0, 1, 0, 1], [0, 1, 1, 0, 0, 1, 1], [0, 0, 0, 1, 1, 1, 1]])
        rx, c = p().astype(int), p(0, 1).astype(int)
        eq(H @ c % 2, np.zeros(3), L2, 'parity-check matrix: corrected word is a codeword')
        eq(np.dot(H @ rx % 2, [1, 2, 4]), s['err'], L2, 'syndrome = error position')
        eq(c[[2, 4, 5, 6]], [int(v) for v in format(s['word'], '04b')], L2, 'data bits recovered')
    elif id == 'autocorrelation':
        x = sin(s['f'], t(256, 256)) + s['noise'] * js_noise(43, 256)
        v = signal.correlate(x, x)
        lags = signal.correlation_lags(len(x), len(x))
        eq(p(), v[abs(lags) < 128] / v[len(x) - 1], L1, 'scipy correlate of the regenerated noisy signal', 1e-12, 0)
    elif id == 'wiener':
        x = sin(8, t(512, 512))
        eq(p(0, 2), x, L2, 'clean signal regenerated in Python')
        z = p(0, 1)
        noise = z - x
        g = np.mean(x * x) / (np.mean(x * x) + np.mean(noise ** 2))
        eq(p(), g * z, L3, 'scalar Wiener gain')
        eq(np.mean(noise ** 2), np.mean(x * x) / 10 ** (s['snr'] / 10), L2, 'noise power matches target SNR', 0, .05)
        true(np.mean((x - g * z) ** 2) <= np.mean(noise ** 2) + 1e-12, L4, 'MSE out <= MSE in')
    elif id == 'kalman':
        z = p()
        x, P, K, y = 0, 1, 0, []
        for v in z:
            pred = P + s['Q']
            K = pred / (pred + s['R'])
            x = (1 - K) * x + K * v
            P = (1 - K) * pred
            y.append(x)
        eq(p(0, 2), y, L3, 'scalar Kalman recursion')
        Q, R = s['Q'], s['R']
        P_inf = (-Q + np.sqrt(Q * Q + 4 * Q * R)) / 2
        K_inf = (P_inf + Q) / (P_inf + Q + R)
        eq(met(r, 0), K_inf, L2, 'steady-state gain from the Riccati equation', .0006, 0)
    elif id == 'psd':
        N = s['N']
        x = s['amp'] * sin(40, t(1024, 512)) + .5 * np.asarray(fixtures['12'])
        _, y = signal.welch(x, fs=512, window='hann', nperseg=N, noverlap=N // 2, detrend=False)
        eq(p(), 10 * np.log10(np.maximum(1e-12, y)), L1, 'scipy welch (periodic Hann)', 1e-7)
    elif id == 'montecarlo':
        x = np.asarray(fixtures['92'])[:s['n']] * s['sigma']
        eq(p(0, 1), stats.norm.pdf(p(0, 1, 'x'), scale=s['sigma']), L1, 'scipy norm.pdf')
        eq(met(r, 0), x.mean(), L3, 'sample mean', .00051, 0)
        eq(met(r, 1), x.var(), L3, 'sample variance', .00051, 0)
        counts, _ = np.histogram(x, bins=40, range=(-4 * s['sigma'], 4 * s['sigma']))
        eq(p(), counts / (s['n'] * 8 * s['sigma'] / 40), L1, 'numpy histogram density')
    elif id == 'equalizer':
        fs = 8192

        def cookbook(kind, f0, gain, q=np.sqrt(.5)):
            # Independent transcription of the RBJ Audio EQ Cookbook (shelf slope S = 1).
            A = 10 ** (gain / 40)
            w0 = 2 * np.pi * f0 / fs
            cw, sw = np.cos(w0), np.sin(w0)
            if kind == 'peaking':
                al = sw / (2 * q)
                b, a = [1 + al * A, -2 * cw, 1 - al * A], [1 + al / A, -2 * cw, 1 - al / A]
            else:
                al = sw / 2 * np.sqrt((A + 1 / A) * (1 / 1 - 1) + 2)
                k = 2 * np.sqrt(A) * al
                if kind == 'lowshelf':
                    b = [A * ((A + 1) - (A - 1) * cw + k), 2 * A * ((A - 1) - (A + 1) * cw), A * ((A + 1) - (A - 1) * cw - k)]
                    a = [(A + 1) + (A - 1) * cw + k, -2 * ((A - 1) + (A + 1) * cw), (A + 1) + (A - 1) * cw - k]
                else:
                    b = [A * ((A + 1) + (A - 1) * cw + k), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - k)]
                    a = [(A + 1) - (A - 1) * cw + k, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - k]
            return np.r_[b, a] / a[0]

        sos = np.array([cookbook('lowshelf', 250, s['low']), cookbook('peaking', 800, s['mid'], 1),
                        cookbook('highshelf', 2500, s['high'])])
        for row, w, g, what in ((sos[0], 0, s['low'], 'low shelf |H(0)|'), (sos[1], 2 * np.pi * 800 / fs, s['mid'], 'peaking |H(f0)|'),
                                (sos[2], np.pi, s['high'], 'high shelf |H(fs/2)|')):
            eq(20 * np.log10(abs(signal.freqz(row[:3], row[3:], worN=[w])[1][0])), g, L2, what, 1e-9)
        f = p(0, 0, 'x')
        _, h = signal.sosfreqz(sos, worN=2 * np.pi * f / fs)
        eq(p(), 20 * np.log10(np.abs(h)), L3, 'cascade response (cookbook + scipy sosfreqz)', 1e-9)
        x = sum(sin(ff, t(fs, fs)) / 3 for ff in (100, 800, 3000))
        y = signal.sosfilt(sos, x)
        after = amp(y[fs // 2:])
        eq(p(1, 1), after[after > .001], L3, 'filtered spectrum (cookbook + scipy sosfilt)', 1e-9)
        gains = [20 * np.log10(after[f0 // 2] / amp(x[fs // 2:])[f0 // 2]) for f0 in (100, 800, 3000)]
        eq([float(str(r['metrics'][i][1]).split('→ ')[1].split(' ')[0]) for i in range(3)], gains, L3, 'measured tone gains', .0051, 0)
    elif id == 'denoise':
        y = p(0, 1)
        z = np.fft.fft(y)
        z[abs(z) / len(y) < s['threshold']] = 0
        eq(p(), np.fft.ifft(z).real, L1, 'numpy fft threshold + ifft')
    elif id == 'pitch':
        x = sin(s['f'], t(2048, 2048)) + s['harm'] * sin(2 * s['f'], t(2048, 2048))
        a = amp(x)
        eq(p(), a, L1, 'numpy rfft amplitude')
        eq(p(0, 1, 'x'), [1 + np.argmax(a[1:])], L1, 'numpy argmax peak')
    elif id == 'compressor':
        x = p(0, 1, 'x')
        y = x - np.maximum(x - s['threshold'], 0) * (1 - 1 / s['ratio'])
        eq(p(0, 1), y, L3, 'static curve')
        # Independent path: integrate the slope definition (unity gain below T, 1/R above), anchored
        # at the lowest level (below every threshold). Midpoint slopes on a grid whose nodes include
        # T: exact for a piecewise-constant slope.
        u = np.linspace(-80, 0, 80001)
        mid = (u[:-1] + u[1:]) / 2
        yu = -80 + np.concatenate([[0], np.cumsum(np.where(mid < s['threshold'], 1, 1 / s['ratio']) * np.diff(u))])
        eq(p(0, 1), np.interp(x, u, yu), L2, 'integral of the slope definition', 1e-9, 0)
        eq(p(0, 0), x, L2, 'reference line: unity gain')
        above = x > s['threshold'] + 1
        if np.any(above):
            slope = np.diff(p(0, 1)[above]) / np.diff(x[above])
            eq(slope, np.full(slope.shape, 1 / s['ratio']), L4, 'slope 1/R above threshold')
    elif id == 'audiofft':
        x = sin(s['f'], t(4096, 4096)) + s['a'] * sin(2 * s['f'], t(4096, 4096)) + s['a'] / 2 * sin(3 * s['f'], t(4096, 4096))
        eq(p(1), amp(x), L1, 'numpy rfft amplitude')
    elif id == 'chirp':
        eq(p(), signal.chirp(p(0, 0, 'x'), f0=s['f0'], f1=s['f1'], t1=1), L1, 'scipy chirp')
    elif id == 'fmcw':
        fd = 2 * s['range'] * s['bw'] * 1e9 / constants.c
        eq(p(), cos(fd, p(0, 0, 'x')), L3, 'beat signal')
        eq(met(r, 1), constants.c / (2 * s['bw'] * 1e6), L2, 'range resolution c/2B', .0051, 0)
        eq(p(1), amp(p()), L1, 'numpy rfft amplitude')
    elif id == 'beamforming':
        theta = np.deg2rad(p(0, 0, 'x'))
        delta = np.sin(theta) - np.sin(np.deg2rad(s['theta']))
        eq(p(), np.abs(np.sinc(s['N'] * delta / 2) / np.sinc(delta / 2)), L2, 'Dirichlet kernel closed form')
    elif id == 'matched':
        seq = np.array([1 if (i * i + 3 * i) % 7 < 3 else -1 for i in range(16)])
        x = np.zeros(96)
        x[s['delay']:s['delay'] + 16] = seq
        x += s['noise'] * js_noise(942, 96)
        ref = signal.correlate(x, seq)
        eq(p(), x, L3, 'received signal + noise regenerated in Python', 1e-12, 0)
        eq(p(1), ref, L1, 'scipy correlate of the regenerated received signal', 1e-12, 0)
        eq(p(1, 0, 'x'), signal.correlation_lags(len(p()), len(seq)), L1, 'scipy lags')
        eq(met(r, 1), signal.correlation_lags(96, 16)[np.argmax(ref)], L1, 'peak lag = argmax of the scipy correlation', 0, 0)
        if s['noise'] <= 0.4:  # up to the default noise; the peak may legitimately move beyond it
            eq(met(r, 1), s['delay'], L2, 'peak lag = true delay', 0, 0)
    elif not any(group.check(SimpleNamespace(id=id, case=case, s=s, r=r, p=p, eq=eq, true=true, met=lambda n: met(r, n),
                                              L1=L1, L2=L2, L3=L3, L4=L4, noise=fixtures)) for group in GROUPS):
        raise AssertionError('No benchmark for ' + id)



# Reviewed rc.1 inventory, independent of the current Node export.
# Update explicitly when adding or retiring a model or stress case.
CASE_COUNTS = {
    'adaptive': 4,
    'ask': 1,
    'audiofft': 1,
    'autocorrelation': 2,
    'bandpass': 1,
    'beamforming': 3,
    'ber': 4,
    'bilinear': 7,
    'bpsk': 1,
    'butterworth': 3,
    'cfar': 5,
    'chebyshev': 3,
    'chirp': 2,
    'complexmix': 1,
    'compressor': 1,
    'convolution': 2,
    'correlation': 2,
    'ctft': 1,
    'decimation': 5,
    'denoise': 2,
    'dft': 1,
    'doppler': 1,
    'dsb': 2,
    'energy': 1,
    'envelope': 6,
    'epicycles': 1,
    'equalization': 6,
    'equalizer': 3,
    'exponential': 1,
    'eye': 2,
    'filters': 3,
    'fir': 3,
    'fmcw': 3,
    'fourier': 3,
    'fsk': 1,
    'goertzel': 15,
    'haar': 2,
    'hamming': 3,
    'hilbert': 4,
    'invariance': 1,
    'kalman': 3,
    'laplace': 1,
    'lpc': 6,
    'matched': 3,
    'modulation': 2,
    'montecarlo': 1,
    'movingavg': 1,
    'noise': 1,
    'notch': 1,
    'ofdm': 1,
    'pcm': 3,
    'phasor': 1,
    'pitch': 2,
    'pll': 5,
    'pm': 1,
    'polezero': 4,
    'polyphase': 7,
    'psd': 3,
    'qam': 3,
    'qam256': 4,
    'quantization': 1,
    'raisedcosine': 5,
    'rangedoppler': 4,
    'reconstruct': 1,
    'rls': 6,
    'roc': 6,
    'sampling': 3,
    'series': 1,
    'sine': 1,
    'ssb': 4,
    'stability': 3,
    'standard': 3,
    'step': 1,
    'stepresponse': 3,
    'stft': 3,
    'superposition': 3,
    'symmetry': 1,
    'upsample': 3,
    'wiener': 3,
    'window': 3,
    'zeropad': 4,
    'ztransform': 1,
}


def main():
    failures = {}
    expected = {name if i == 0 else f'{name}__{i}'
                for name, count in CASE_COUNTS.items() for i in range(count)}
    for label, required, actual in [('cases', expected, set(data)),
                                    ('models', set(CASE_COUNTS), set(fields))]:
        if required != actual:
            print(f'FAIL inventory {label}: missing={sorted(required-actual)}, unexpected={sorted(actual-required)}')
            sys.exit(1)
    for case, v in data.items():
        try:
            check(case, v['state'], v['result'])
            if not checks.get(case):  # a case that executed no check must fail, not be skipped
                raise AssertionError(f'{case}: no check executed')
            print('PASS', case)
        except Exception as e:
            failures[case] = str(e)
            print('FAIL', case, e)

    # Coverage: every option value offered by the UI must appear in a validated case.
    uncovered = []
    for model, flds in fields.items():
        for f in flds:
            used = {str(v['state'][f['key']]) for k, v in data.items() if k.split('__')[0] == model}
            uncovered += [f'{model}.{f["key"]}={o}' for o in f['options'] if str(o) not in used]
    if uncovered:
        failures['_coverage'] = 'option values never validated: ' + ', '.join(uncovered)
        print('FAIL coverage', uncovered)

    passed = [c for c in data if c in checks and c not in failures]
    models = {c.split('__')[0] for c in data}
    passed_models = {c.split('__')[0] for c in passed} - {c.split('__')[0] for c in failures}
    by_model = {}
    for c in passed:
        by_model.setdefault(c.split('__')[0], set()).update(x['level'] for x in checks[c])
    strongest = {m: min(lv, key=LEVELS.index) for m, lv in by_model.items()}
    level_summary = {lv: sorted(m for m, s in strongest.items() if s == lv) for lv in LEVELS}
    check_counts = {lv: sum(1 for c in passed for x in checks[c] if x['level'] == lv) for lv in LEVELS}
    report = {
        'numpy': np.__version__, 'scipy': scipy.__version__,
        'total_models': len(models), 'passed_models': len(passed_models),
        'total_cases': len(data), 'passed_cases': len(passed), 'failed': failures,
        'points_checked': sum(x['points'] for c in passed for x in checks[c]),
        'levels': {L1: 'NumPy/SciPy routine computing the quantity from the inputs',
                   L2: 'closed form, quadrature or theory via a different computational path',
                   L3: 'same published algorithm independently re-coded in Python (detects coding errors only)',
                   L4: 'invariant or consistency property only'},
        'checks_by_level': check_counts,
        'models_by_strongest_level': level_summary,
        'option_coverage': 'all option values validated' if not uncovered else uncovered,
        'cases': {c: checks[c] for c in passed},
        'scope': 'Numerical verification of displayed observables for defaults, extrema-type stress cases and every '
                 'UI option value. Not experimental validation, not external peer review, not certification.'}
    if '--check' not in sys.argv:
        Path('public/signal/validation.json').write_text(json.dumps(report, indent=2) + '\n')
    print(f"{len(passed_models)}/{len(models)} models; {len(passed)}/{len(data)} cases; {report['points_checked']} numerical observations")
    print('strongest evidence per model: ' + ', '.join(f'{lv.split("-")[0]} {len(level_summary[lv])}' for lv in LEVELS))
    print('checks by level: ' + ', '.join(f'{lv.split("-")[0]} {n}' for lv, n in check_counts.items()))
    sys.exit(bool(failures))


if __name__ == '__main__':
    main()
