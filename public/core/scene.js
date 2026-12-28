import { sine } from './dsp.js';
// Orthographic, separated planes of the exact 2-component signal. The cursor is
// an inspection marker, not a physical time-domain simulation.
export function signalScene(
  canvas,
  { f1 = 25, f2 = 80, amp = 0.6, cursor = 0.43, lang = 'fr' } = {}
) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = w * d;
  canvas.height = h * d;
  const c = canvas.getContext('2d');
  c.scale(d, d);
  const compact = w < 510,
    left = compact ? 62 : 104,
    right = compact ? 12 : 30,
    tilt = compact ? 25 : 62,
    length = Math.max(40, w - left - right - tilt),
    top = h * 0.21,
    sep = h * 0.29,
    scale = h * 0.095;
  const tmax = 0.16;
  const t = cursor * tmax;
  const dark = '#121618',
    grid = '#344044',
    colors = ['#77f1cf', '#f9b37a', '#a7b9ff'];
  c.fillStyle = dark;
  c.fillRect(0, 0, w, h);
  const grad = c.createRadialGradient(w * 0.6, h * 0.5, 0, w * 0.6, h * 0.5, w * 0.8);
  grad.addColorStop(0, '#1c3030');
  grad.addColorStop(1, dark);
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  const fns = [t => sine(f1, t) + amp * sine(f2, t), t => sine(f1, t), t => amp * sine(f2, t)];
  const labels =
    lang === 'fr'
      ? ['Signal somme', 'Composante 1', 'Composante 2']
      : ['Combined signal', 'Component 1', 'Component 2'];
  const details = ['x(t)', f1.toFixed(0) + ' Hz', f2.toFixed(0) + ' Hz'];
  const P = (u, j, y = 0, z = 0) => [
    left + u * length + z * tilt,
    top + j * sep - y * scale - z * 18
  ];
  const path = (pts, color, width = 1) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  };
  c.font = (compact ? '9' : '11') + 'px ui-monospace, monospace';
  c.textBaseline = 'middle';
  for (let j = 2; j >= 0; j--) {
    const points = [P(0, j, 0, 0), P(1, j, 0, 0), P(1, j, 0, 1), P(0, j, 0, 1)];
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = 'rgba(99,159,153,.065)';
    c.fill();
    c.strokeStyle = '#425254';
    c.stroke();
    for (let n = 0; n <= 8; n++) path([P(n / 8, j), P(n / 8, j, 0, 1)], grid);
    for (let n = 1; n < 4; n++) path([P(0, j, 0, n / 4), P(1, j, 0, n / 4)], grid);
    const a = Array.from({ length: 500 }, (_, i) => {
      const u = i / 499;
      return P(u, j, fns[j](u * tmax), 0.5);
    });
    c.shadowBlur = 12;
    c.shadowColor = colors[j];
    path(a, colors[j], compact ? 1.5 : 2);
    c.shadowBlur = 0;
    const [x, y] = P(cursor, j, fns[j](t), 0.5);
    path([P(cursor, j, 0, 0.5), [x, y]], '#d3e2d9', 1);
    c.beginPath();
    c.arc(x, y, 4, 0, Math.PI * 2);
    c.fillStyle = colors[j];
    c.fill();
    c.fillStyle = colors[j];
    c.textAlign = 'left';
    c.fillText(compact ? details[j] : labels[j], 8, top + j * sep - 7);
    c.fillStyle = '#a1aeac';
    if (!compact) c.fillText(details[j], 8, top + j * sep + 9);
    c.textAlign = 'right';
    c.fillStyle = colors[j];
    c.fillText(fns[j](t).toFixed(2), w - 9, top + j * sep - 16);
  }
  c.setLineDash([4, 4]);
  path([P(cursor, 0, 0, 0.5), P(cursor, 2, 0, 0.5)], '#dce5d56b');
  c.setLineDash([]);
  c.textAlign = 'left';
  c.fillStyle = '#839798';
  c.fillText('0 ms', left, h - 11);
  c.textAlign = 'right';
  c.fillText('160 ms', left + length, h - 11);
  c.textAlign = 'center';
  c.fillStyle = '#e7e9da';
  c.fillText('t = ' + (t * 1000).toFixed(1) + ' ms', left + length / 2, h - 11);
}
