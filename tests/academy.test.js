// Practical labs: every numerical answer is recomputed here by an independent
// formula and, where an experiment exists, compared with that experiment's run()
// output for the parameters given in the lab steps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { labs, fill } from '../public/academy/labs.js';
import { makeModules } from '../public/signal/experiments.js';
import { bibliography } from '../public/signal/bibliography.js';

const modules = makeModules(a => a);
const run = (id, change = {}) => {
  const m = modules.find(x => x.id === id);
  const state = { ...Object.fromEntries(m.fields.map(f => [f.key, f.value])), ...change };
  return m.run(state);
};
const metric = (r, label) => {
  const row = r.metrics.find(x => x[0] === label);
  assert.ok(row, 'metric ' + label);
  return row[1];
};
const num = v => parseFloat(String(v));
const close = (a, b, tol, what) =>
  assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b} (±${tol})`);
const c = 299792458;

// Gaussian tail Q(x) by composite Simpson integration of the normal density
// (independent of any library or model code), and its inverse by bisection.
function Q(x) {
  const n = 20000,
    b = x + 40,
    h = (b - x) / n,
    f = t => Math.exp((-t * t) / 2) / Math.sqrt(2 * Math.PI);
  let s = f(x) + f(b);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(x + i * h);
  return (s * h) / 3;
}
const invert = (fn, target, lo, hi) => {
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (fn(mid) > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};
const db = x => 10 * Math.log10(x);
const lin = x => 10 ** (x / 10);
// Gray-coded 16-QAM bit error rate (exact per-dimension 4-PAM expression).
const ber16 = ebDb => {
  const x = Math.sqrt((4 * lin(ebDb)) / 5);
  return (3 * Q(x) + 2 * Q(3 * x) - Q(5 * x)) / 4;
};
const serQam = (M, esDb) => {
  const p = 2 * (1 - 1 / Math.sqrt(M)) * Q(Math.sqrt((3 * lin(esDb)) / (M - 1)));
  return 1 - (1 - p) ** 2;
};
// Independent DTFT of the two-tone record of the zero-padding lab, sampled on N points.
function twoTone(df, N) {
  const fs = 512,
    L = 128,
    out = [];
  for (let k = 0; k <= N / 2; k++) {
    const f = (k * fs) / N;
    let re = 0,
      im = 0;
    for (let n = 0; n < L; n++) {
      const x =
        Math.sin((2 * Math.PI * 40 * n) / fs) + Math.sin((2 * Math.PI * (40 + df) * n) / fs);
      re += x * Math.cos((2 * Math.PI * f * n) / fs);
      im -= x * Math.sin((2 * Math.PI * f * n) / fs);
    }
    out.push({ x: f, y: Math.hypot(re, im) });
  }
  return out;
}
// Resolved: a dip of at least 10 % between the two tone frequencies.
const resolved = (pts, df) => {
  const at = f => pts.reduce((b, q) => (Math.abs(q.x - f) < Math.abs(b.x - f) ? q : b)).y;
  const inside = pts.filter(q => q.x > 40 && q.x < 40 + df).map(q => q.y);
  return inside.length > 0 && Math.min(...inside) < 0.9 * Math.min(at(40), at(40 + df));
};
const firstResolved = spectrum => {
  for (let df = 1; df <= 12; df++) if (resolved(spectrum(df), df)) return df;
  return null;
};
// Independent linearised second-order PLL: phase error after a phase step.
function pllSettling(kp, ki, stepDeg, tolDeg = 2, n = 2000) {
  let integ = 0,
    est = 0,
    last = 0;
  const theta = (stepDeg * Math.PI) / 180;
  for (let i = 0; i < n; i++) {
    const e = theta - est;
    if (Math.abs((e * 180) / Math.PI) > tolDeg) last = i + 1;
    integ += ki * e;
    est += kp * e + integ;
  }
  return last;
}
const rice = (bnT, zeta) => {
  const t = bnT / (zeta + 1 / (4 * zeta)),
    d = 1 + 2 * zeta * t + t * t;
  return { kp: (4 * zeta * t) / d, ki: (4 * t * t) / d };
};

// For each lab: independent values (and tolerance) for every answer key, plus
// checks against the experiment.
const verify = {
  'vibration-aliasing': () => {
    const alias = (f, fs) => Math.abs(f - fs * Math.round(f / fs));
    assert.equal(num(metric(run('sampling', { f: 35, fs: 50 }), 'Fréquence repliée')), 15);
    assert.equal(num(metric(run('sampling', { f: 35, fs: 80 }), 'Fréquence repliée')), 35);
    assert.equal(num(metric(run('sampling', { f: 35, fs: 60 }), 'Fréquence repliée')), 25);
    return { alias50: [alias(35, 50), 0], fsmin: [2 * 35, 0], alias60: [alias(35, 60), 0] };
  },
  'adc-resolution': () => {
    const theory = (b, a = 1) => 6.02 * b + 1.76 + 20 * Math.log10(a);
    const snr = (bits, a) => num(metric(run('quantization', { bits, a }), 'SNR'));
    close(snr(8, 1), theory(8), 1, 'SNR 8 bits');
    close(snr(12, 1), theory(12), 1, 'SNR 12 bits');
    close(snr(8, 1) - snr(8, 0.5), 20 * Math.log10(2), 0.5, 'drop');
    assert.ok(snr(11, 1) < 70 && snr(12, 1) > 70);
    return {
      snr8: [theory(8), 0.05],
      drop: [20 * Math.log10(2), 0.05],
      bmin: [(70 - 1.76) / 6.02, 0.05],
      bits70: [Math.ceil((70 - 1.76) / 6.02), 0],
      snr12: [theory(12), 0.05]
    };
  },
  'two-tone-resolution': () => {
    const fromModel = n => firstResolved(df => run('zeropad', { df, n }).plots[0].series[0].data);
    const independent = n => firstResolved(df => twoTone(df, n));
    assert.equal(fromModel(1024), independent(1024));
    assert.equal(fromModel(128), independent(128));
    assert.equal(num(metric(run('zeropad', { n: 1024 }), 'Δf bins')), 0.5);
    return {
      bin: [512 / 1024, 0],
      rayleigh: [1 / (128 / 512), 0],
      resolved: [independent(1024), 0],
      resolved128: [independent(128), 0]
    };
  },
  'ecg-notch': () => {
    close(num(metric(run('notch', { fc: 50, q: 8 }), 'BW')), 50 / 8, 0.06, 'BW Q=8');
    close(num(metric(run('notch', { fc: 50, q: 5 }), 'BW')), 10, 0.06, 'BW Q=5');
    close(num(metric(run('notch', { fc: 50, q: 2 }), 'BW')), 25, 0.06, 'BW Q=2');
    return { bw8: [50 / 8, 0], qmin: [50 / 10, 0], bw2: [50 / 2, 0] };
  },
  'traffic-doppler': () => {
    const fd = v => (2 * v * 24e9) / c;
    close(num(metric(run('doppler', { v: 20, fc: 24 }), 'f_D')), fd(20), 0.01, 'fD 20');
    close(num(metric(run('doppler', { v: 36, fc: 24 }), 'f_D')), fd(36), 0.01, 'fD 36');
    return { lambda: [(c / 24e9) * 100, 0.005], fd20: [fd(20), 0.05], fd36: [fd(36), 0.05] };
  },
  'fmcw-budget': () => {
    const T = 1e-3,
      fb = (B, R) => (2 * (B / T) * R) / c;
    close(
      num(metric(run('fmcw', { range: 50, bw: 100 }), 'f_b')),
      fb(100e6, 50) / 1e3,
      0.005,
      'fb'
    );
    close(
      num(metric(run('fmcw', { range: 50, bw: 200 }), 'f_b')),
      fb(200e6, 50) / 1e3,
      0.005,
      'fb 200'
    );
    close(num(metric(run('fmcw', { bw: 100 }), 'ΔR')), c / 2e8, 0.005, 'ΔR');
    return {
      dr100: [c / (2 * 100e6), 0.005],
      fb100: [fb(100e6, 50) / 1e3, 0.005],
      rmax: [(c * 256e3) / (2 * (100e6 / T)), 0.05],
      dr200: [c / (2 * 200e6), 0.005],
      fb200: [fb(200e6, 50) / 1e3, 0.005]
    };
  },
  'ofdm-numerology': () => {
    close(num(metric(run('ofdm', { df: 25 }), 'T')), 1000 / 25, 1e-9, 'T 25 Hz');
    close(num(metric(run('ofdm', { df: 10 }), 'T')), 1000 / 10, 1e-9, 'T 10 Hz');
    const tu = 1e6 / 15e3;
    return {
      tu: [tu, 0.005],
      t25: [1000 / 25, 0],
      eff: [(100 * tu) / (tu + 4.7), 0.05],
      t10: [1000 / 10, 0]
    };
  },
  'dtmf-goertzel': () => {
    const rows = [697, 770, 852, 941],
      cols = [1209, 1336, 1477],
      keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'],
      tone = k => [rows[Math.floor(keys.indexOf(k) / 3)], cols[keys.indexOf(k) % 3]];
    for (const k of ['9', '*']) {
      const r = run('goertzel', { digit: k, noise: 0.2 });
      assert.equal(metric(r, 'Touche décodée'), k);
      assert.equal(metric(r, 'Fréquences détectées'), tone(k).join(' + ') + ' Hz');
      assert.equal(metric(r, 'Multiplications réelles (8 raies)'), 8 * 205);
    }
    return {
      low9: [tone('9')[0], 0],
      high9: [tone('9')[1], 0],
      k852: [Math.round((205 * 852) / 8000), 0],
      df: [8000 / 205, 0.005],
      mults: [8 * 205, 0],
      lowStar: [tone('*')[0], 0],
      highStar: [tone('*')[1], 0]
    };
  },
  'bilinear-prewarp': () => {
    const fs = 8000,
      fc = 3000,
      f3 = (fs / Math.PI) * Math.atan((Math.PI * fc) / fs);
    const off = run('bilinear', { type: 'lowpass', order: 4, fc, prewarp: 'off' }),
      on = run('bilinear', { type: 'lowpass', order: 4, fc, prewarp: 'on' });
    close(num(metric(off, 'Fréquence à −3 dB')), f3, 0.5, 'warped −3 dB');
    close(num(metric(on, '|H(f_c)|')), 20 * Math.log10(Math.SQRT1_2), 0.001, '|H(fc)|');
    return {
      f3: [f3, 0.5],
      omega: [2 * fs * Math.tan((Math.PI * fc) / fs), 0.5],
      mag: [20 * Math.log10(Math.SQRT1_2), 0.005]
    };
  },
  'ber-link-budget': () => {
    const bpsk = e => Q(Math.sqrt(2 * lin(e)));
    const eb = invert(bpsk, 1e-3, 0, 20),
      eb16 = invert(ber16, 1e-3, 0, 20);
    const theo = (mod, e) => num(metric(run('ber', { mod, eb: e }), 'TEB théorique'));
    close(theo('bpsk', 7), bpsk(7), bpsk(7) * 1e-3, 'BPSK theory 7 dB');
    close(theo('qam16', 10), ber16(10), ber16(10) * 1e-2, '16-QAM theory 10 dB');
    assert.ok(theo('qam16', 10) > 1e-3 && theo('qam16', 11) < 1e-3);
    return {
      xq: [Math.sqrt(2 * lin(eb)), 0.005],
      margin: [7 - eb, 0.005],
      eb: [eb, 0.005],
      ber7: [bpsk(7), 0.005e-4],
      eb16: [eb16, 0.05],
      extra: [eb16 - eb, 0.06]
    };
  },
  'qam-order': () => {
    const ser = (order, snr) => num(metric(run('qam', { order, snr }), 'SER')) / 100;
    for (const [M, s] of [
      [16, 20],
      [64, 20],
      [64, 26]
    ]) {
      const p = serQam(M, s),
        sigma = Math.sqrt((p * (1 - p)) / 1024);
      close(ser(M, s), p, 4 * sigma + 1 / 1024, `SER ${M}-QAM ${s} dB`);
    }
    const best = Math.max(...[4, 16, 64].filter(M => serQam(M, 20) < 0.01));
    return {
      ser16: [serQam(16, 20), 0.05e-5],
      ser64: [100 * serQam(64, 20), 0.05],
      order: [best, 0],
      ser64b: [serQam(64, 26), 0.05e-5]
    };
  },
  'cfar-threshold': () => {
    const alpha = p => 16 * (p ** (-1 / 16) - 1);
    close(num(metric(run('cfar', { train: 16, pfa: -4 }), 'α')), alpha(1e-4), 1e-6, 'α −4');
    close(num(metric(run('cfar', { train: 16, pfa: -6 }), 'α')), alpha(1e-6), 1e-6, 'α −6');
    return {
      alpha4: [alpha(1e-4), 0.005],
      known: [Math.log(1e4), 0.005],
      loss: [db(alpha(1e-4) / Math.log(1e4)), 0.005],
      alpha6: [alpha(1e-6), 0.005]
    };
  },
  'kalman-tuning': () => {
    // Steady state from iterating the Riccati recursion (not the closed form of the lab text).
    const gain = (Q, R) => {
      let P = 1,
        K = 0;
      for (let i = 0; i < 10000; i++) {
        const pm = P + Q;
        K = pm / (pm + R);
        P = (1 - K) * pm;
      }
      return K;
    };
    close(num(metric(run('kalman', { Q: 0.15, R: 1 }), 'K')), gain(0.15, 1), 0.0005, 'K 0.15');
    close(num(metric(run('kalman', { Q: 0.01, R: 1 }), 'K')), gain(0.01, 1), 0.0005, 'K 0.01');
    return { k15: [gain(0.15, 1), 0.0005], k01: [gain(0.01, 1), 0.0005] };
  },
  'lms-step': () => {
    const a = run('adaptive', { mu: 3 }),
      b = run('adaptive', { mu: 5 });
    assert.equal(num(metric(a, '2 / max x²')), 2);
    assert.equal(num(metric(a, '2 / E[x²]')), 4);
    assert.equal(metric(a, 'Verdict mesuré'), 'Converge');
    assert.equal(metric(b, 'Verdict mesuré'), 'Diverge');
    const r = run('rls', { input: 'colored' });
    assert.ok(num(r.metrics[0][1]) < num(r.metrics[1][1]), 'RLS below LMS with coloured input');
    return { bmax: [2 / 1, 0], bmean: [2 / 0.5, 0] };
  },
  'range-doppler-77': () => {
    const lambda = c / 77e9,
      Tc = 50e-6,
      dv = n => lambda / (2 * n * Tc);
    for (const n of [64, 128]) {
      const r = run('rangedoppler', { range: 12, velocity: 5, bw: 300, chirps: String(n) });
      close(num(metric(r, 'Δv')), dv(n), 0.0005, 'Δv ' + n);
      close(num(metric(r, 'ΔR')), c / 6e8, 0.0001, 'ΔR');
      close(num(metric(r, 'Vitesse estimée')), 5, dv(n) / 2, 'velocity estimate');
    }
    return {
      dr: [c / (2 * 300e6), 0.00005],
      lambda: [lambda * 1e3, 0.005],
      dv64: [dv(64), 0.0005],
      vmax: [lambda / (4 * Tc), 0.005],
      dv128: [dv(128), 0.0005]
    };
  },
  'pll-design': () => {
    const g = rice(0.02, 0.7),
      g2 = rice(0.04, 0.7);
    const r = run('pll'),
      r2 = run('pll', { bn: 0.04 });
    close(num(metric(r, 'K_p')), g.kp, 1e-9, 'Kp');
    close(num(metric(r, 'K_i')), g.ki, 1e-9, 'Ki');
    const ts = num(metric(r, 'Temps d’établissement (2°)')),
      ts2 = num(metric(r2, 'Temps d’établissement (2°)'));
    // The independent linear loop and the sine-detector model agree within 15 %.
    close(ts, pllSettling(g.kp, g.ki, 45), 0.15 * ts, 'settling linear model');
    close(ts2, pllSettling(g2.kp, g2.ki, 45), 0.15 * ts2, 'settling linear model, 2·Bn');
    assert.ok(num(metric(run('pll', { step: 0, df: 0.002 }), 'Erreur finale |e|')) < 0.1);
    return { kp: [g.kp, 0.00005], ki: [g.ki, 0.000005], ts: [ts, 0], ts2: [ts2, 0] };
  }
};

test('at least 12 labs, every level represented, complete structure', () => {
  assert.ok(labs.length >= 12);
  for (let l = 0; l < 5; l++)
    assert.ok(
      labs.some(x => x.level === l),
      'level ' + l
    );
  assert.equal(new Set(labs.map(x => x.id)).size, labs.length);
  for (const lab of labs) {
    for (const k of ['title', 'context', 'predict'])
      assert.equal(lab[k].length, 2, lab.id + ' ' + k);
    for (const k of ['objectives', 'steps', 'questions', 'correction', 'mistakes']) {
      assert.ok(lab[k].length > 0, lab.id + ' ' + k);
      for (const pair of lab[k])
        assert.ok(pair.length === 2 && pair[0] !== pair[1], lab.id + ' ' + k + ' translated');
    }
    for (const id of lab.experiments)
      assert.ok(
        modules.some(m => m.id === id),
        lab.id + ' experiment ' + id
      );
    for (const r of lab.refs) assert.ok(bibliography[r], lab.id + ' ref ' + r);
  }
});
for (const lab of labs)
  test(
    'lab ' + lab.id + ': answers recomputed independently and checked against the experiment',
    () => {
      const expected = verify[lab.id];
      assert.ok(expected, 'no verification for ' + lab.id);
      const values = expected();
      assert.deepEqual(
        Object.keys(values).sort(),
        Object.keys(lab.answers).sort(),
        'every answer verified'
      );
      for (const [k, [v, tol]] of Object.entries(values)) {
        const [stored, , digits] = lab.answers[k];
        // Displayed value: rounding to the stated digits must not exceed half a unit.
        const half = Math.abs(stored) > 0 && Math.abs(stored) < 1e-3 ? 0 : 0.5 * 10 ** -digits;
        close(stored, v, tol + half, `${lab.id}.${k}`);
      }
    }
  );
test('every placeholder resolves in both languages; French uses the decimal comma', () => {
  for (const lab of labs)
    for (const [fr, en] of lab.correction) {
      const f = fill(fr, lab, 'fr'),
        e = fill(en, lab, 'en');
      assert.ok(!/\{\w+\}/.test(f + e));
      for (const [k, [v, , d]] of Object.entries(lab.answers))
        if (d > 0 && fr.includes('{' + k + '}') && Math.abs(v) >= 1e-3)
          assert.ok(!/\d\.\d/.test(f.match(/[\d\s.,]+/g).join('')), lab.id);
    }
});
test('French texts use the formal imperative and correction numbers come from answers or the statement', () => {
  const tu = /\b(Ouvre|Règle|Choisis|Relève|Passe|Calcule|Observe|Augmente|Diminue)\b/;
  for (const lab of labs) {
    const all = [
      lab.context,
      lab.predict,
      ...lab.steps,
      ...lab.questions,
      ...lab.correction,
      ...lab.mistakes
    ];
    for (const [fr] of all) assert.ok(!tu.test(fr), lab.id + ': ' + fr);
    // Numbers written in corrections (outside placeholders) must already be given in
    // the statement, or be formula constants.
    const given = new Set(
      [lab.context, ...lab.steps, ...lab.questions, lab.predict]
        .flatMap(p => p.join(' ').match(/\d+(?:[.,]\d+)?/g) || [])
        .map(s => s.replace(',', '.'))
    );
    // Formula constants and digits of c (299 792 458 m/s); anything else must be an answer.
    const constants = new Set([
      '0',
      '1',
      '2',
      '3',
      '4',
      '5',
      '10',
      '20',
      '6.02',
      '1.76',
      '299',
      '792',
      '458'
    ]);
    for (const [fr, en] of lab.correction)
      for (const s of [fr, en]
        .join(' ')
        .replace(/\{\w+\}/g, '')
        .match(/\d+(?:[.,]\d+)?/g) || [])
        assert.ok(
          given.has(s.replace(',', '.')) || constants.has(s.replace(',', '.')),
          `${lab.id}: number ${s} in correction`
        );
  }
});
