import { makeComputer } from './compute.js';
const compute = makeComputer();
self.onmessage = e => {
  try {
    const response = compute(e.data);
    self.postMessage(response, [
      response.output.buffer,
      response.spectra[0].amplitude.buffer,
      response.spectra[1].amplitude.buffer
    ]);
  } catch (error) {
    self.postMessage({ id: e.data.id, error: error.message });
  }
};
