import { chapters } from './curriculum.js';
// Lightweight list (generated): the landing page does not need the models themselves.
import { catalog } from './catalog.js';
import { sine } from '../core/dsp.js';
const $ = id => document.getElementById(id);
let lang = localStorage.getItem('signal-language') === 'en' ? 'en' : 'fr';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = reduced.matches,
  cursor = 0.37,
  previous = 0,
  frame;
const modules = catalog;
const canvas = $('landing-wave');
function translate() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-fr]').forEach(e => (e.textContent = e.dataset[lang]));
  document
    .querySelectorAll('[data-label-fr]')
    .forEach(e => e.setAttribute('aria-label', e.dataset[lang === 'fr' ? 'labelFr' : 'labelEn']));
  for (const l of ['fr', 'en']) $(l).setAttribute('aria-pressed', String(l === lang));
  $('subjects').innerHTML = chapters
    .filter(c => modules.some(m => m.chapter === c.id))
    .map(c => {
      const ms = modules.filter(m => m.chapter === c.id);
      return (
        '<a href="./signal/' +
        ms[0].id +
        '"><span>' +
        c.name[lang === 'fr' ? 0 : 1] +
        '</span><small>' +
        ms.length +
        '</small><span aria-hidden="true">↗</span></a>'
      );
    })
    .join('');
  updateButton();
  draw();
}
function updateButton() {
  const b = $('motion-toggle');
  b.textContent = paused ? '▶' : 'Ⅱ';
  b.setAttribute('aria-pressed', String(paused));
  b.setAttribute(
    'aria-label',
    lang === 'fr'
      ? paused
        ? 'Animer le curseur'
        : 'Mettre en pause'
      : paused
        ? 'Animate cursor'
        : 'Pause'
  );
}
const staticLayer = document.createElement('canvas');
let staticKey = '';
/** Grid, curves and names: redrawn only when the size or a frequency changes. */
function drawStatic(c, d, w, h, l, r, layers, X, T) {
  c.setTransform(d, 0, 0, d, 0, 0);
  c.clearRect(0, 0, w, h);
  c.font = '11px ui-monospace,monospace';
  c.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const x = X(i / 8);
    c.strokeStyle = '#ffffff0f';
    c.beginPath();
    c.moveTo(x, 14);
    c.lineTo(x, h - 25);
    c.stroke();
  }
  layers.forEach((s, j) => {
    const y = h * (0.19 + j * 0.3),
      a = h * 0.066;
    c.strokeStyle = '#ffffff26';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(l, y);
    c.lineTo(w - r, y);
    c.stroke();
    c.strokeStyle = s.color;
    c.lineWidth = j === 0 ? 2.45 : 1.55;
    c.beginPath();
    for (let i = 0; i <= 480; i++) {
      const u = i / 480,
        p = y - a * s.fn(u * T);
      i ? c.lineTo(X(u), p) : c.moveTo(X(u), p);
    }
    c.stroke();
    c.fillStyle = s.color;
    c.fillText(s.name, 6, y + 3);
  });
}
function draw() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const d = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
  }
  const c = canvas.getContext('2d');
  const l = 48,
    r = 25,
    area = w - l - r,
    f1 = +$('f1').value,
    f2 = +$('f2').value,
    T = 0.16;
  const layers = [
    { fn: t => sine(f1, t) + 0.6 * sine(f2, t), color: '#f9ba76', name: 'x(t)' },
    { fn: t => sine(f1, t), color: '#f1e9d8', name: 'x₁(t)' },
    { fn: t => 0.6 * sine(f2, t), color: '#83aeca', name: 'x₂(t)' }
  ];
  const X = u => l + u * area;
  const key = [canvas.width, canvas.height, f1, f2].join();
  if (staticKey !== key) {
    staticKey = key;
    staticLayer.width = canvas.width;
    staticLayer.height = canvas.height;
    drawStatic(staticLayer.getContext('2d'), d, w, h, l, r, layers, X, T);
  }
  // Each frame: copy the static layer, then draw the moving cursor only.
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.drawImage(staticLayer, 0, 0);
  c.setTransform(d, 0, 0, d, 0, 0);
  c.font = '11px ui-monospace,monospace';
  layers.forEach((s, j) => {
    const y = h * (0.19 + j * 0.3),
      a = h * 0.066;
    c.fillStyle = s.color;
    c.beginPath();
    c.arc(X(cursor), y - a * s.fn(cursor * T), 4, 0, Math.PI * 2);
    c.fill();
  });
  c.strokeStyle = '#f9ba7690';
  c.lineWidth = 1;
  c.setLineDash([3, 5]);
  c.beginPath();
  c.moveTo(X(cursor), 7);
  c.lineTo(X(cursor), h - 27);
  c.stroke();
  c.setLineDash([]);
  // The moving cursor label is clamped inside the plot and the fixed end labels
  // are hidden while it overlaps them (previously '1.0 ms' was drawn over '0 ms').
  const text = (cursor * 160).toFixed(1).replace('.', lang === 'fr' ? ',' : '.') + ' ms',
    half = c.measureText(text).width / 2,
    centre = Math.max(l + half, Math.min(w - r - half, X(cursor))),
    gap = 8;
  c.fillStyle = '#a1a7ad';
  c.textAlign = 'left';
  if (centre - half > l + c.measureText('0 ms').width + gap) c.fillText('0 ms', l, h - 8);
  c.textAlign = 'right';
  if (centre + half < w - r - c.measureText('160 ms').width - gap)
    c.fillText('160 ms', w - r, h - 8);
  c.textAlign = 'center';
  c.fillStyle = '#f9ba76';
  c.fillText(text, centre, h - 8);
  c.textAlign = 'left';
}
function tick(time) {
  if (paused || document.hidden) {
    frame = undefined;
    previous = 0;
    return;
  }
  if (previous) cursor = (cursor + (time - previous) / 5500) % 1;
  previous = time;
  draw();
  frame = requestAnimationFrame(tick);
}
function start() {
  if (!paused && !document.hidden && !frame) frame = requestAnimationFrame(tick);
}
$('motion-toggle').onclick = () => {
  paused = !paused;
  updateButton();
  if (paused && frame) {
    cancelAnimationFrame(frame);
    frame = undefined;
    previous = 0;
  } else start();
};
for (const k of ['f1', 'f2'])
  $(k).oninput = () => {
    $(k + '-out').value = $(k).value + ' Hz';
    draw();
  };
for (const l of ['fr', 'en'])
  $(l).onclick = () => {
    lang = l;
    localStorage.setItem('signal-language', l);
    translate();
  };
reduced.addEventListener('change', e => {
  if (e.matches) {
    paused = true;
    updateButton();
    draw();
  }
});
document.addEventListener('visibilitychange', start);
new ResizeObserver(draw).observe(canvas);
translate();
start();
