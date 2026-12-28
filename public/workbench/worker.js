import { process, statistics, spectrumAt, waveEnvelope } from './engine.js';
import { timeFrequency, diagnostics } from './advanced.js';
self.onmessage = e => {
  const {
    id,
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
  } = e.data;
  try {
    const output = process(input, fs, stages),
      a = spectrumAt(input, fs, start, fftSize, window),
      b = spectrumAt(output, fs, start, fftSize, window);
    const response = {
      id,
      output,
      tf: [timeFrequency(input, fs, tfSize), timeFrequency(output, fs, tfSize)],
      diagnostics: [diagnostics(input, threshold), diagnostics(output, threshold)],
      stats: [statistics(input), statistics(output)],
      spectra: [a, b],
      waves: [
        waveEnvelope(input, fs, start, length, 1600, origin),
        waveEnvelope(output, fs, start, length, 1600, origin)
      ]
    };
    self.postMessage(response, [output.buffer, a.amplitude.buffer, b.amplitude.buffer]);
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
