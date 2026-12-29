/**
 * Drawing as a sequence of steps: plot() runs them all at once; plotSteps() lets a caller pause
 * between steps (each series, every 1024 heatmap cells) to keep the page responsive. The canvas calls and their
 * order are the same in both cases, so the pixels are identical.
 */
export function plot(canvas, series, opts) {
  const steps = plotSteps(canvas, series, opts);
  while (!steps.next().done);
}
export function* plotSteps(
  canvas,
  series,
  {
    xlim,
    ylim,
    xlabel = 't (s)',
    ylabel = '',
    scatter = false,
    equal = false,
    decimal = '.',
    cells = false, // reference colour path (hsl strings), used by tests to prove identical pixels
    size // optional [width, height] already measured by the caller (avoids a forced layout)
  } = {}
) {
  const [width, height] = size || [canvas.clientWidth, canvas.clientHeight];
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
  const label = (v, step) => tickLabel(v, step).replace('.', decimal);
  const xs = niceTicks(minX, maxX, Math.max(3, Math.min(8, Math.round(w / 90)))),
    ys = niceTicks(minY, maxY, Math.max(3, Math.min(6, Math.round(h / 45))));
  ctx.textAlign = 'center';
  for (const v of xs.values) {
    const x = X(v);
    ctx.beginPath();
    ctx.moveTo(x, t);
    ctx.lineTo(x, t + h);
    ctx.stroke();
    ctx.fillText(label(v, xs.step), x, t + h + 16);
  }
  ctx.textAlign = 'right';
  for (const v of ys.values) {
    const y = Y(v);
    ctx.beginPath();
    ctx.moveTo(l, y);
    ctx.lineTo(l + w, y);
    ctx.stroke();
    ctx.fillText(label(v, ys.step), l - 7, y + 4);
  }
  // Frame, so the plot area stays delimited when no tick falls on an edge.
  ctx.strokeRect(l, t, w, h);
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
    yield; // axes and labels, then one step per series (each stays a short task)
    ctx.strokeStyle = s.color || '#60e5d0';
    ctx.fillStyle = s.color || '#60e5d0';
    ctx.lineWidth = s.width || 1.7;
    ctx.globalAlpha = s.alpha ?? 1;
    ctx.beginPath();
    if (s.mode === 'heatmap') {
      let n = 0;
      for (const p of s.data) {
        if (++n % 1024 === 0) yield;
        const a = Math.max(
          0,
          Math.min(1, (p.z - (s.zmin ?? -60)) / ((s.zmax ?? 0) - (s.zmin ?? -60)))
        );
        ctx.fillStyle = cells
          ? 'hsl(' + Math.round(230 - 65 * a) + ' 90% ' + Math.round(9 + 52 * a) + '%)'
          : heatColor(Math.round(230 - 65 * a), Math.round(9 + 52 * a));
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

/**
 * Round tick positions (1, 2 or 5 × 10^k) inside [min, max], about `target` intervals.
 * The axis limits are not changed: ticks are placed at round values within them.
 */
export function niceTicks(min, max, target = 5) {
  const span = max - min;
  if (!(span > 0) || !Number.isFinite(span)) return { step: 1, values: [min] };
  const raw = span / target,
    power = 10 ** Math.floor(Math.log10(raw)),
    // nearest of 1, 2, 5, 10 × 10^k on a logarithmic scale
    step = Number(
      [1, 2, 5, 10]
        .map(m => m * power)
        .sort((a, b) => Math.abs(Math.log(a / raw)) - Math.abs(Math.log(b / raw)))[0]
        .toPrecision(12)
    );
  const values = [];
  for (let k = Math.ceil(min / step - 1e-9); k * step <= max + step * 1e-9; k++)
    values.push(k === 0 ? 0 : Number((k * step).toPrecision(12)));
  return { step, values };
}
/** One format per axis: decimals needed by the step, or scientific notation for extreme steps. */
export function tickLabel(v, step) {
  if (v === 0) return '0';
  if (step < 1e-3 || step >= 1e6) return Number(v.toPrecision(3)).toExponential();
  return v.toFixed(Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)));
}

// Heatmap colours as #rrggbb: same sRGB bytes as the CSS hsl(h 90% l%) they replace (CSS Color 4
// conversion), but parsed by the browser's fast hexadecimal path instead of the hsl() parser.
const heatCache = new Map();
function heatColor(h, l) {
  const key = h * 1000 + l;
  let c = heatCache.get(key);
  if (!c) {
    const light = l / 100,
      a = 0.9 * Math.min(light, 1 - light),
      f = n => {
        const k = (n + h / 30) % 12;
        return Math.round(255 * (light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
      };
    c = '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
    heatCache.set(key, c);
  }
  return c;
}
