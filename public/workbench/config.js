// Save / restore of a workbench configuration (chain, analysis settings and,
// for synthetic sources, the generator parameters). The exported JSON report is
// itself a valid configuration file. Parsing is strict: unknown stage types,
// missing or non-finite parameters and unexpected values are rejected.
export const STAGE_PARAMS = {
  lowpass: ['fc', 'q'],
  highpass: ['fc', 'q'],
  bandpass: ['fc', 'q'],
  notch: ['fc', 'q'],
  moving: ['n'],
  gain: ['db'],
  dc: [],
  normalize: []
};
export const SETTINGS = {
  view: ['all', '1', '.1', '.02'],
  fftSize: ['1024', '2048', '4096', '8192', '16384', '32768'],
  window: ['hann', 'rect'],
  tfSize: ['256', '512', '1024', '2048']
};
const GENERATOR_KINDS = ['sine', 'chirp', 'dual', 'impulse'];
const fail = code => {
  throw Error('config_' + code);
};
const finite = v => typeof v === 'number' && Number.isFinite(v);

/** Validates a parsed object and returns a normalised configuration. */
export function normalizeConfig(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('format');
  if (!Array.isArray(raw.chain) || raw.chain.length > 32) fail('chain');
  const chain = raw.chain.map(s => {
    if (!s || !Object.hasOwn(STAGE_PARAMS, s.type)) fail('stage');
    const stage = { type: s.type, bypass: s.bypass === true };
    for (const k of STAGE_PARAMS[s.type]) {
      const v = typeof s[k] === 'string' ? Number(s[k]) : s[k];
      if (!finite(v)) fail('parameter');
      stage[k] = v;
    }
    return stage;
  });
  const settings = {};
  for (const [k, allowed] of Object.entries(SETTINGS))
    if (raw.settings?.[k] !== undefined) {
      const v = String(raw.settings[k]);
      if (!allowed.includes(v)) fail('setting');
      settings[k] = v;
    }
  for (const k of ['position', 'threshold'])
    if (raw.settings?.[k] !== undefined) {
      if (!finite(raw.settings[k])) fail('setting');
      settings[k] = raw.settings[k];
    }
  let generator = null;
  if (raw.generator) {
    const g = raw.generator;
    if (!GENERATOR_KINDS.includes(g.kind)) fail('generator');
    generator = { kind: g.kind };
    for (const k of ['fs', 'duration', 'f0', 'f1', 'amplitude', 'noise', 'seed']) {
      if (g[k] === undefined && k === 'seed') continue;
      if (!finite(g[k])) fail('generator');
      generator[k] = g[k];
    }
  }
  return { chain, settings, generator };
}
export const parseConfig = text => {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    fail('format');
  }
  return normalizeConfig(raw);
};
