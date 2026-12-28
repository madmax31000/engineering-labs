// Workbench computation with memoisation. The expensive steps (filter chain,
// spectrogram, diagnostics) only depend on the source and on a few settings;
// moving the analysis window, changing the FFT size or the window type reuses them.
import { process, statistics, spectrumAt, waveEnvelope } from './engine.js';
import { timeFrequency, diagnostics } from './advanced.js';

export function makeComputer() {
  const memo = new Map();
  // One cached value per slot; a new key replaces the previous value.
  const cached = (slot, key, make) => {
    const hit = memo.get(slot);
    if (hit && hit.key === key) return hit.value;
    const value = make();
    memo.set(slot, { key, value });
    return value;
  };
  return message => {
    const {
      id,
      sourceKey,
      input,
      fs,
      origin,
      stages,
      start,
      length,
      fftSize,
      window,
      tfSize = 512,
      threshold = 1
    } = message;
    // Without a sourceKey nothing is reused (the caller cannot vouch for identity).
    const base = sourceKey === undefined ? Math.random() + ':' + id : sourceKey + '|' + fs,
      chain = base + '|' + JSON.stringify(stages);
    const output = cached('output', chain, () => process(input, fs, stages)),
      tf = [
        cached('tf-in', base + '|' + tfSize, () => timeFrequency(input, fs, tfSize)),
        cached('tf-out', chain + '|' + tfSize, () => timeFrequency(output, fs, tfSize))
      ],
      diag = [
        cached('diag-in', base + '|' + threshold, () => diagnostics(input, threshold)),
        cached('diag-out', chain + '|' + threshold, () => diagnostics(output, threshold))
      ],
      stats = [
        cached('stats-in', base, () => statistics(input)),
        cached('stats-out', chain, () => statistics(output))
      ],
      a = spectrumAt(input, fs, start, fftSize, window),
      b = spectrumAt(output, fs, start, fftSize, window);
    return {
      id,
      // The cached output must stay usable here: send a copy that can be transferred.
      output: output.slice(),
      tf,
      diagnostics: diag,
      stats,
      spectra: [a, b],
      waves: [
        waveEnvelope(input, fs, start, length, 1600, origin),
        waveEnvelope(output, fs, start, length, 1600, origin)
      ]
    };
  };
}
