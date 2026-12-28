import { makeModules } from '../public/signal/experiments.js';
import { gaussian } from '../public/core/dsp.js';
const variants = { autocorrelation: { noise: 0 }, eye: { noise: 0 }, matched: { noise: 0 } };
const stress = {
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
  hilbert: [{ f: 50, a: 2 }],
  ssb: [{ fm: 20, index: 2 }],
  dsb: [{ fm: 2, index: 0 }],
  envelope: [{ fm: 20, index: 2 }],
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
  matched: [{ delay: 60, noise: 0 }],
  hamming: [
    { word: 0, err: 0 },
    { word: 15, err: 7 }
  ],
  pitch: [{ f: 500, harm: 0.8 }],
  kalman: [
    { Q: 0.01, R: 5 },
    { Q: 2, R: 0.1 }
  ]
};
const data = {};
for (const m of makeModules((a, b) => a)) {
  const state = Object.fromEntries(m.fields.map(f => [f.key, f.value]));
  Object.assign(state, variants[m.id] || {});
  data[m.id] = { state, result: m.run(state) };
  for (const [i, change] of (stress[m.id] || []).entries()) {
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
console.log(JSON.stringify(data));
