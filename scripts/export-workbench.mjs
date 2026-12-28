import { readFileSync, writeFileSync } from 'node:fs';
import {
  readWav,
  readCsv,
  process as applyPipeline,
  spectrumAt,
  csvExport,
  wavExport,
  statistics
} from '../public/workbench/engine.js';
const req = JSON.parse(readFileSync(process.argv[2], 'utf8')),
  results = [];
for (const c of req.cases) {
  let x;
  if (c.wav) {
    const b = readFileSync(c.wav);
    const s = readWav(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    x = s.signals[c.channel || 0];
  } else if (c.csv) x = readCsv(readFileSync(c.csv, 'utf8'), c.fs).signals[0];
  else x = Float64Array.from(c.input);
  const y = applyPipeline(x, c.fs, c.stages),
    fft = spectrumAt(y, c.fs, c.start || 0, c.fftSize || 1024, c.window || 'hann');
  results.push({
    id: c.id,
    input: [...x],
    output: [...y],
    stats: statistics(y),
    fft: { ...fft, amplitude: [...fft.amplitude] }
  });
  if (c.export) {
    writeFileSync(c.export + '.wav', Buffer.from(wavExport(y, c.fs)));
    writeFileSync(c.export + '.csv', csvExport(x, y, c.fs));
  }
}
console.log(JSON.stringify(results));
