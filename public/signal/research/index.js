// Research-grade experiment groups added for 1.0.0. Each group exports
// `(tr) => Module[]`; a module may carry `stress` (validation variants) and `refs`
// (keys of ../bibliography.js).
import { commsModules } from './comms.js';
import { estimationModules } from './estimation.js';
export const researchModules = tr => [...commsModules(tr), ...estimationModules(tr)];
