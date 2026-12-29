// Computes one experiment off the main thread (first drawing of a pre-rendered page).
// Same model code as the page: the result is identical, only the thread differs.
import { GROUPS } from './groups.js';

self.onmessage = async ({ data: { group, id, state, lang } }) => {
  try {
    const tr = (a, b) => (lang === 'fr' ? a : b),
      model = (await GROUPS[group]())(tr).find(m => m.id === id);
    self.postMessage({ ok: true, result: model.run(state) });
  } catch (e) {
    self.postMessage({ ok: false, error: String(e) });
  }
};
