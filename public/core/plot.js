export function plot(
  canvas,
  series,
  { xlim, ylim, xlabel = 't (s)', ylabel = '', scatter = false, equal = false, decimal = '.' } = {}
) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (!width || !height) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  let l = 65,
    r = 25,
    t = 12,
    b = 39,
    w = width - l - r,
    h = height - t - b;
  if (scatter || equal) {
    const side = Math.min(w, h);
    l += (w - side) / 2;
    t += (h - side) / 2;
    w = h = side;
  }
  const all = series.flatMap(s => s.data);
  let minX = xlim?.[0] ?? Math.min(...all.map(p => p.x)),
    maxX = xlim?.[1] ?? Math.max(...all.map(p => p.x)),
    minY = ylim?.[0] ?? Math.min(0, ...all.map(p => p.y)),
    maxY = ylim?.[1] ?? Math.max(0, ...all.map(p => p.y));
  if (maxX === minX) maxX++;
  if (maxY === minY) maxY++;
  const X = x => l + ((x - minX) / (maxX - minX)) * w,
    Y = y => t + ((maxY - y) / (maxY - minY)) * h;
  ctx.font = '11px ui-monospace, monospace';
  ctx.fillStyle = '#a2b1ad';
  ctx.strokeStyle = '#334141';
  ctx.lineWidth = 1;
  const fmt = (x, span) =>
    Math.abs(x) < Math.abs(span) * 0.0005
      ? '0'
      : Number(x.toPrecision(3)).toString().replace('.', decimal);
  for (let i = 0; i <= 5; i++) {
    let x = l + (w * i) / 5;
    ctx.beginPath();
    ctx.moveTo(x, t);
    ctx.lineTo(x, t + h);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(fmt(minX + ((maxX - minX) * i) / 5, maxX - minX), x, t + h + 16);
  }
  for (let i = 0; i <= 4; i++) {
    let y = t + (h * i) / 4;
    ctx.beginPath();
    ctx.moveTo(l, y);
    ctx.lineTo(l + w, y);
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillText(fmt(maxY - ((maxY - minY) * i) / 4, maxY - minY), l - 7, y + 4);
  }
  ctx.textAlign = 'center';
  ctx.fillText(xlabel, l + w / 2, height - 3);
  ctx.save();
  ctx.translate(11, t + h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(ylabel, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(l, t, w, h);
  ctx.clip();
  for (const s of series) {
    ctx.strokeStyle = s.color || '#60e5d0';
    ctx.fillStyle = s.color || '#60e5d0';
    ctx.lineWidth = s.width || 1.7;
    ctx.globalAlpha = s.alpha ?? 1;
    ctx.beginPath();
    if (s.mode === 'heatmap') {
      for (const p of s.data) {
        const a = Math.max(
          0,
          Math.min(1, (p.z - (s.zmin ?? -60)) / ((s.zmax ?? 0) - (s.zmin ?? -60)))
        );
        ctx.fillStyle = 'hsl(' + Math.round(230 - 65 * a) + ' 90% ' + Math.round(9 + 52 * a) + '%)';
        const x = X(p.x - s.dx / 2),
          y = Y(p.y + s.dy / 2),
          rw = Math.max(1, X(p.x + s.dx / 2) - x),
          rh = Math.max(1, Y(p.y - s.dy / 2) - y);
        ctx.fillRect(x, y, rw + 0.3, rh + 0.3);
      }
    } else if (s.mode === 'dots' || scatter) {
      for (const p of s.data) {
        ctx.beginPath();
        ctx.arc(X(p.x), Y(p.y), s.radius || 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (s.mode === 'stems') {
      for (const p of s.data) {
        ctx.moveTo(X(p.x), Y(0));
        ctx.lineTo(X(p.x), Y(p.y));
      }
      ctx.stroke();
      for (const p of s.data) {
        ctx.beginPath();
        ctx.arc(X(p.x), Y(p.y), 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      s.data.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))));
      ctx.stroke();
    }
  }
  ctx.restore();
}
export const xy = (ys, fs = 1) => Array.from(ys, (y, i) => ({ x: i / fs, y }));
