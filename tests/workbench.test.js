import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readCsv,
  readWav,
  wavExport,
  csvExport,
  process,
  statistics,
  biquad,
  applyBiquad,
  spectrumAt,
  waveEnvelope,
  demo,
  channelData,
  MAX_SAMPLES
} from '../public/workbench/engine.js';
const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const arr = (n, fn) => Float64Array.from({ length: n }, (_, i) => fn(i));
const equ = (a, b, tol = 1e-9) => {
  assert.equal(a.length, b.length);
  a.forEach((v, i) => close(v, b[i], tol));
};
const ref = arr(
  1024,
  i =>
    0.8 * Math.sin((2 * Math.PI * 32 * i) / 1024) +
    0.4 * Math.cos((2 * Math.PI * 200 * i) / 1024) +
    0.1
);
for (const delimiter of [',', ';', '\t'])
  test('CSV time/value ' + JSON.stringify(delimiter), () => {
    const text = [
      'time' + delimiter + 'value',
      ...Array.from(ref.slice(0, 20)).map((v, i) => v)
    ].join('\n');
    const actual = [
      'time' + delimiter + 'value',
      ...Array.from(ref.slice(0, 20), (v, i) => [i / 1000, v].join(delimiter))
    ].join('\n');
    const s = readCsv(actual, 1);
    close(s.fs, 1000);
    equ(s.signals[0], ref.slice(0, 20));
  });
test('CSV single column with explicit rate', () => {
  let s = readCsv(['value', ...ref].join('\n'), 2048);
  assert.equal(s.fs, 2048);
  equ(s.signals[0], ref);
});
test('CSV rejects malformed numeric data', () =>
  assert.throws(() => readCsv(Array(18).fill('abc,3').join('\n'), 1000), /csv_numeric/));
test('CSV rejects nonuniform or backwards timestamps', () => {
  for (const t of ['0.0007', '0.0015']) {
    let a = Array.from({ length: 20 }, (_, i) => [i === 1 ? t : i * 0.001, 1].join(','));
    assert.throws(() => readCsv(a.join('\n'), 1000), /csv_time/);
  }
});
test('CSV rejects blank value', () =>
  assert.throws(
    () =>
      readCsv(Array.from({ length: 20 }, (_, i) => (i === 4 ? '4,' : i + ',1')).join('\n'), 1000),
    /csv_numeric/
  ));
test('CSV invalid rate and short data', () => {
  assert.throws(() => readCsv('1\n2', 1), /too_short/);
  assert.throws(() => readCsv(Array(20).fill('1').join('\n'), 0), /invalid_rate/);
});
test('CSV rejects excess columns', () =>
  assert.throws(() => readCsv(Array(20).fill('0,1,2').join('\n'), 1000), /csv_columns/));
test('CSV exported comparison reimport retains input, output and time origin', () => {
  const y = process(ref, 1024, [{ type: 'gain', db: 6 }]);
  const s = readCsv(csvExport(ref, y, 1024, 2), 1);
  equ(s.signals[0], ref);
  equ(s.signals[1], y);
  close(s.fs, 1024);
  close(s.origin, 2);
});
test('Float32 WAV round trip preserves amplitudes above 1 without clipping', () => {
  const x = arr(20, i => (i - 10) / 3);
  const s = readWav(wavExport(x, 48000));
  assert.equal(s.fs, 48000);
  assert.equal(s.bits, 32);
  equ(s.signals[0], x, 2e-7);
});
function pcm(bits, channels = 1) {
  const samples = 20,
    align = (bits / 8) * channels,
    n = 44 + samples * align,
    b = new ArrayBuffer(n),
    d = new DataView(b);
  const s = (p, v) => [...v].forEach((c, j) => d.setUint8(p + j, c.charCodeAt(0)));
  s(0, 'RIFF');
  d.setUint32(4, n - 8, true);
  s(8, 'WAVE');
  s(12, 'fmt ');
  d.setUint32(16, 16, true);
  d.setUint16(20, 1, true);
  d.setUint16(22, channels, true);
  d.setUint32(24, 8000, true);
  d.setUint32(28, 8000 * align, true);
  d.setUint16(32, align, true);
  d.setUint16(34, bits, true);
  s(36, 'data');
  d.setUint32(40, samples * align, true);
  for (let i = 0; i < samples; i++)
    for (let ch = 0; ch < channels; ch++) {
      const p = 44 + i * align + (ch * bits) / 8,
        v = (ch ? 1 : -1) * 0.5 * 2 ** (bits - 1);
      if (bits === 8) d.setUint8(p, v + 128);
      if (bits === 16) d.setInt16(p, v, true);
      if (bits === 24) {
        for (let j = 0; j < 3; j++) d.setUint8(p + j, (v >> (8 * j)) & 255);
      }
      if (bits === 32) d.setInt32(p, v, true);
    }
  return b;
}
for (const bits of [8, 16, 24, 32])
  test('WAV PCM ' + bits + ' bit signed stereo', () => {
    const s = readWav(pcm(bits, 2));
    assert.equal(s.channels, 2);
    equ(s.signals[0], Array(20).fill(-0.5));
    equ(s.signals[1], Array(20).fill(0.5));
    equ(channelData(s, 'mix'), Array(20).fill(0));
  });
test('WAV malformed or truncated files rejected', () => {
  assert.throws(() => readWav(new ArrayBuffer(17)), /wav_format/);
  assert.throws(() => readWav(pcm(16).slice(0, 50)), /wav_format/);
});
test('WAV rejects non-integer rate and float overflow', () => {
  assert.throws(() => wavExport(ref, 1.5), /wav_rate/);
  assert.throws(() => wavExport([1e50], 48000), /wav_range/);
});
test('empty processing chain preserves signal, source not mutated', () => {
  const y = process(ref, 1024, []);
  equ(y, ref);
  assert.notEqual(y, ref);
});
test('gain and bypass', () => {
  const y = process(ref, 1024, [
    { type: 'gain', db: 20 },
    { type: 'dc', bypass: true }
  ]);
  equ(
    y,
    ref.map(v => v * 10)
  );
});
test('DC removal yields zero mean', () =>
  close(statistics(process(ref, 1024, [{ type: 'dc' }])).mean, 0));
test('peak normalization leaves silence unchanged', () => {
  close(statistics(process(ref, 1024, [{ type: 'normalize' }])).peak, 1);
  equ(process([0, 0, 0], 1024, [{ type: 'normalize' }]), [0, 0, 0]);
});
test('moving average causal zero extension', () =>
  equ(process([1, 2, 3, 4], 1024, [{ type: 'moving', n: 3 }]), [1 / 3, 1, 2, 3]));
test('stage order is meaningful', () => {
  const x = [1, 2, 3];
  const a = process(x, 1024, [{ type: 'normalize' }, { type: 'dc' }]);
  const b = process(x, 1024, [{ type: 'dc' }, { type: 'normalize' }]);
  assert.notDeepEqual(a, b);
  close(statistics(b).peak, 1);
});
test('invalid filter/gain/average parameters rejected', () => {
  for (const fc of [0, 512, NaN])
    assert.throws(() => biquad('lowpass', 1024, fc, 0.7), /filter_bounds/);
  assert.throws(() => process(ref, 1024, [{ type: 'gain', db: 100 }]), /gain_bounds/);
  assert.throws(() => process(ref, 1024, [{ type: 'moving', n: 1.5 }]), /moving_bounds/);
});
for (const type of ['lowpass', 'highpass', 'bandpass', 'notch'])
  test('biquad response is finite and stable ' + type, () => {
    const y = applyBiquad(
      arr(4096, i => (i === 0 ? 1 : 0)),
      biquad(type, 1024, 100, Math.SQRT1_2)
    );
    assert.ok(y.every(Number.isFinite));
    assert.ok(Math.abs(y.at(-1)) < 1e-10);
  });
test('rectangular spectrum preserves on-bin amplitude, DC, Nyquist', () => {
  const x = arr(1024, i => 0.5 + 0.7 * Math.sin((2 * Math.PI * 64 * i) / 1024) + 0.3 * (-1) ** i);
  let s = spectrumAt(x, 1024, 0, 1024, 'rect');
  close(s.amplitude[0], 0.5);
  close(s.amplitude[64], 0.7);
  close(s.amplitude[512], 0.3);
  close(s.peakHz, 64);
});
test('Hann amplitude calibrated to coherent gain', () => {
  let s = spectrumAt(
    arr(4096, i => 0.8 * Math.sin((2 * Math.PI * 128 * i) / 4096)),
    4096,
    0,
    4096,
    'hann'
  );
  close(s.amplitude[128], 0.8, 1e-8);
});
test('spectrum observes valid block without padding', () => {
  let s = spectrumAt(ref.slice(0, 900), 1024, 850, 1024, 'rect');
  assert.equal(s.n, 512);
  assert.equal(s.start, 388);
});
test('envelope retains narrow impulse and absolute time', () => {
  let x = arr(8192, i => (i === 1234 ? 10 : 0));
  let q = waveEnvelope(x, 1000, 0, x.length, 100, 4);
  assert.ok(q.some(v => v.y === 10 && Math.abs(v.x - 5.234) < 1e-10));
  assert.ok(q.length <= 200);
});
test('demo has 30 and 240 Hz; low-pass reduces second tone', () => {
  const s = demo(),
    x = s.signals[0],
    y = process(x, s.fs, [{ type: 'dc' }, { type: 'lowpass', fc: 80, q: Math.SQRT1_2 }]);
  const a = spectrumAt(x, s.fs, 4096, 4096, 'hann'),
    b = spectrumAt(y, s.fs, 4096, 4096, 'hann');
  const k = 240 / a.df;
  assert.ok(b.amplitude[k] < a.amplitude[k] * 0.13);
  assert.ok(b.amplitude[30 / a.df] > 0.75);
});

// v2: French spreadsheet exports (semicolon or tab columns, decimal comma, accented headers).
test('CSV French decimal comma with semicolon separator and accented header', () => {
  const text = [
    'temps (s);tension (µV)',
    ...Array.from(ref.slice(0, 40)).map(
      (v, i) => `${String(i / 500).replace('.', ',')};${String(v).replace('.', ',')}`
    )
  ].join('\r\n');
  const s = readCsv(text, 1);
  close(s.fs, 500, 1e-6);
  equ(s.signals[0], ref.slice(0, 40));
});
test('CSV French decimal comma with tab separator, single value column', () => {
  const text = [
    'durée\tvaleur',
    ...Array.from(ref.slice(0, 20)).map(
      (v, i) => `${String(i / 1000).replace('.', ',')}\t${String(v).replace('.', ',')}`
    )
  ].join('\n');
  equ(readCsv(text, 1).signals[0], ref.slice(0, 20));
});
test('CSV semicolon file still accepts period decimals and exponents', () => {
  const text = Array.from({ length: 20 }, (_, i) => `${i * 1e-3};${(i - 10) * 2.5e-3}`).join('\n');
  const s = readCsv(text, 1);
  close(s.fs, 1000, 1e-6);
  close(s.signals[0][0], -0.025);
});
test('CSV decimal comma rejected when comma is the column separator; two commas rejected', () => {
  assert.throws(
    () => readCsv(Array.from({ length: 20 }, (_, i) => `${i},5,1`).join('\n'), 1000),
    /csv_columns/
  );
  assert.throws(
    () => readCsv(Array.from({ length: 20 }, (_, i) => `${i};1,2,3`).join('\n'), 1000),
    /csv_numeric/
  );
  assert.throws(
    () => readCsv(Array.from({ length: 20 }, () => '0;1,5e').join('\n'), 1000),
    /csv_numeric/
  );
});

test('float WAV export has an 18-byte fmt chunk with cbSize = 0 (v2)', () => {
  const signal = Float64Array.from({ length: 64 }, (_, i) => Math.fround(Math.sin(i / 3)));
  const d = new DataView(wavExport(signal, 44100));
  assert.equal(d.getUint32(16, true), 18);
  assert.equal(d.getUint16(20, true), 3);
  assert.equal(d.getUint16(36, true), 0);
  assert.equal(
    String.fromCharCode(d.getUint8(50), d.getUint8(51), d.getUint8(52), d.getUint8(53)),
    'data'
  );
  assert.equal(d.getUint32(4, true), d.byteLength - 8);
  assert.deepEqual(Array.from(readWav(d.buffer).signals[0]), Array.from(signal));
});
