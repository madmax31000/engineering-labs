// Lazy loaders of the model groups (one module each), used by the lab page.
export const GROUPS = {
  base: () => import('./base.js').then(m => m.baseModules),
  extra: () => import('./extra.js').then(m => m.extraModules),
  reference: () => import('./reference.js').then(m => m.referenceModules),
  comms: () => import('./research/comms.js').then(m => m.commsModules),
  estimation: () => import('./research/estimation.js').then(m => m.estimationModules)
};
