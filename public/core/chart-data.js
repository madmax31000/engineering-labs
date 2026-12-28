// Text alternatives for canvas charts: a short summary for aria-label and a
// sampled data table (visually hidden) so screen-reader users can read values.
const esc = s =>
  String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const num = (v, lang) => {
  const s =
    Math.abs(v) >= 1e5 || (v !== 0 && Math.abs(v) < 1e-3)
      ? v.toExponential(2)
      : String(Number(v.toPrecision(4)));
  return lang === 'fr' ? s.replace('.', ',') : s;
};
const names = (p, lang) => {
  const parts = String(p.legend || '').split(' / ');
  return p.series.map((s, i) =>
    parts.length === p.series.length ? parts[i] : (lang === 'fr' ? 'Série ' : 'Series ') + (i + 1)
  );
};
// Loop instead of Math.min(...values): spreading a large spectrogram would overflow the stack.
const range = (values, lang) => {
  let lo = Infinity,
    hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return lo <= hi ? num(lo, lang) + ' … ' + num(hi, lang) : '—';
};

/** One-sentence description of the chart: title, axes and value ranges. */
export function chartSummary(p, lang = 'fr') {
  const fr = lang === 'fr',
    xs = p.series.flatMap(s => s.data.map(d => d.x)),
    ys = p.series.flatMap(s => s.data.map(d => d.y)),
    x = p.opts?.xlabel ?? 't (s)',
    y = p.opts?.ylabel || (fr ? 'valeur' : 'value');
  return (
    p.title +
    (fr ? ' — ' : ' — ') +
    p.series.length +
    (fr ? ' série(s) ; ' : ' series; ') +
    x +
    (fr ? ' : ' : ': ') +
    range(xs, lang) +
    (fr ? ' ; ' : '; ') +
    y +
    (fr ? ' : ' : ': ') +
    range(ys, lang)
  );
}

/** HTML tables (one per series, at most `rows` evenly spaced points). */
export function chartTable(p, lang = 'fr', rows = 24) {
  const fr = lang === 'fr',
    label = names(p, lang),
    x = p.opts?.xlabel ?? 't (s)',
    y = p.opts?.ylabel || (fr ? 'valeur' : 'value');
  return p.series
    .map((s, i) => {
      if (s.mode === 'heatmap') {
        const z = s.data.map(d => d.z);
        return (
          '<p>' +
          esc(label[i]) +
          (fr ? ' : carte de ' : ': map of ') +
          s.data.length +
          (fr ? ' cellules, niveau ' : ' cells, level ') +
          esc(range(z, lang)) +
          ' dB.</p>'
        );
      }
      const n = s.data.length,
        step = Math.max(1, Math.ceil(n / rows)),
        picked = s.data.filter((_, k) => k % step === 0 || k === n - 1);
      return (
        '<table><caption>' +
        esc(p.title + ' — ' + label[i]) +
        (step > 1 ? esc(fr ? ` (1 point sur ${step})` : ` (every ${step}th point)`) : '') +
        '</caption><thead><tr><th scope="col">' +
        esc(x) +
        '</th><th scope="col">' +
        esc(y) +
        '</th></tr></thead><tbody>' +
        picked
          .map(d => '<tr><td>' + num(d.x, lang) + '</td><td>' + num(d.y, lang) + '</td></tr>')
          .join('') +
        '</tbody></table>'
      );
    })
    .join('');
}
