import { makeModules } from '../public/signal/experiments.js';
import { gaussian } from '../public/core/dsp.js';
const stress = {
  qam256: [{ snr: 5 }, { snr: 30 }, { snr: 40 }],
  fourier: [
    { f1: 10, f2: 200, amp: 1.5, n: 256 },
    { f1: 100, f2: 100, amp: 0, n: 512 }
  ],
  sampling: [
    { f: 75, fs: 150 },
    { f: 100, fs: 17 }
  ],
  filters: [
    { fc: 100, mode: 'hp' },
    { fc: 2, mode: 'lp' }
  ],
  convolution: [{ len: 12, k: 30 }],
  modulation: [{ mode: 'FM', fc: 150, fm: 20, index: 2 }],
  qam: [
    { order: 64, snr: 0 },
    { order: 4, snr: 30 }
  ],
  fir: [
    { n: 63, fc: 180 },
    { n: 5, fc: 10 }
  ],
  correlation: [{ delay: 30, width: 10 }],
  butterworth: [
    { n: 8, fc: 10 },
    { n: 1, fc: 100 }
  ],
  chebyshev: [
    { n: 8, ripple: 3 },
    { n: 1, ripple: 0.1 }
  ],
  stepresponse: [
    { zeta: 1, wn: 20 },
    { zeta: 0.1, wn: 2 }
  ],
  stability: [{ a: -1.15 }, { a: 1 }],
  stft: [
    { n: 64, f0: 5, f1: 180 },
    { n: 256, f0: 50, f1: 60 }
  ],
  pcm: [
    { value: -1, bits: 12 },
    { value: 1, bits: 2 }
  ],
  haar: [{ f: 8, edge: 2 }],
  hilbert: [{ f: 50, a: 2 }, { kind: 'am' }, { kind: 'am', f: 5, a: 0.2 }],
  ssb: [{ fm: 20, index: 2 }, { side: 'lsb' }, { side: 'lsb', fm: 2, index: 0 }],
  dsb: [{ fm: 2, index: 0 }],
  envelope: [
    { fm: 20, index: 2 },
    { detector: 'hilbert' },
    { detector: 'hilbert', fm: 20, index: 2 },
    { tau: 50 },
    { tau: 2, index: 0 }
  ],
  denoise: [{ snr: -5, threshold: 0.5 }],
  chirp: [{ f0: 50, f1: 60 }],
  fmcw: [
    { range: 150, bw: 200 },
    { range: 5, bw: 20 }
  ],
  beamforming: [
    { N: 16, theta: -60 },
    { N: 2, theta: 60 }
  ],
  // Default states keep their seeded noise (regenerated in Python); noise-free cases are extra.
  eye: [{ noise: 0 }],
  autocorrelation: [{ noise: 0 }],
  matched: [{ noise: 0 }, { delay: 60, noise: 0 }],
  hamming: [
    { word: 0, err: 0 },
    { word: 15, err: 7 }
  ],
  pitch: [{ f: 500, harm: 0.8 }],
  kalman: [
    { Q: 0.01, R: 5 },
    { Q: 2, R: 0.1 }
  ],
  // Every option value offered by the UI must appear in at least one validated case.
  window: [{ type: 'rect' }, { type: 'hamming', f: 40 }],
  standard: [{ kind: 'triangle' }, { kind: 'saw', f: 20 }],
  zeropad: [{ n: 128 }, { n: 256, df: 12 }, { n: 512, df: 1 }],
  upsample: [{ L: 2 }, { L: 8, f: 30 }],
  decimation: [{ M: 2 }, { M: 8 }, { filter: 'off' }, { M: 8, filter: 'off' }],
  superposition: [{ kind: 'square' }, { kind: 'square', a: 2, b: 0 }],
  psd: [{ N: 64 }, { N: 256, amp: 0 }],
  polezero: [{ pair: 'complex' }, { pair: 'complex', rz: 1, angle: 180 }, { rp: 0, rz: 0 }],
  adaptive: [{ mu: 3 }, { mu: 5 }, { mu: 0.01, gain: 0.2 }],
  equalizer: [
    { low: -12, mid: 12, high: -12 },
    { low: 0, mid: 0, high: 0 }
  ],
  wiener: [{ snr: -10 }, { snr: 20 }]
};
const data = {},
  fields = {};
for (const m of makeModules((a, b) => a)) {
  const state = Object.fromEntries(m.fields.map(f => [f.key, f.value]));
  fields[m.id] = m.fields
    .filter(f => f.options)
    .map(f => ({ key: f.key, options: f.options.map(o => (Array.isArray(o) ? o[0] : o)) }));
  data[m.id] = { state, result: m.run(state) };
  for (const [i, change] of [...(stress[m.id] || []), ...(m.stress || [])].entries()) {
    const v = { ...state, ...change };
    data[m.id + '__' + (i + 1)] = { state: v, result: m.run(v) };
  }
}
// Input fixtures only: independent Python implementation computes the Welch and distribution results.
data._noise = {};
for (const [seed, n] of [
  [12, 1024],
  [92, 1000]
]) {
  const g = gaussian(seed);
  data._noise[seed] = Array.from({ length: n }, () => g());
}
data._fields = fields;
console.log(JSON.stringify(data));
