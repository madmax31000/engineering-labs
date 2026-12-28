import test from 'node:test';
import assert from 'node:assert/strict';
import { makeModules } from '../public/signal/experiments.js';
for (const lang of ['fr', 'en'])
  for (const m of makeModules((fr, en) => (lang === 'fr' ? fr : en))) {
    test(m.id + ' ' + lang + ' default, extrema and each choice', () => {
      const defaults = Object.fromEntries(m.fields.map(f => [f.key, f.value]));
      const variants = [defaults];
      for (const f of m.fields) {
        const vals = f.options ? f.options.map(o => (Array.isArray(o) ? o[0] : o)) : [f.min, f.max];
        for (const v of vals) variants.push({ ...defaults, [f.key]: v });
      }
      for (const s of variants) {
        const r = m.run(s);
        assert.ok(r.plots.length);
        assert.ok(r.metrics.length);
        for (const p of r.plots) {
          assert.ok(p.series.length);
          for (const ser of p.series) {
            assert.ok(ser.data.length);
            for (const v of ser.data) {
              assert.ok(Number.isFinite(v.x));
              assert.ok(Number.isFinite(v.y));
              if (ser.mode === 'heatmap') assert.ok(Number.isFinite(v.z));
            }
          }
        }
      }
    });
  }
