// Semantic MathML; symbols are explicit nodes, not styled plain-text LaTeX.
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const tag = (t, ...v) => '<' + t + '>' + v.join('') + '</' + t + '>';
const i = v => tag('mi', esc(v)),
  n = v => tag('mn', esc(v)),
  o = v => tag('mo', esc(v)),
  row = (...v) => tag('mrow', ...v),
  sub = (a, b) => tag('msub', a, b),
  sup = (a, b) => tag('msup', a, b),
  frac = (a, b) => tag('mfrac', a, b),
  sqrt = a => tag('msqrt', a);
const id = v => i(v),
  p = (...v) => row(o('('), ...v, o(')')),
  br = (...v) => row(o('['), ...v, o(']')),
  abs = v => row(o('|'), v, o('|')),
  fun = (f, ...v) => row(i(f), p(...v)),
  sum = (lo, hi) => tag('munderover', o('∑'), lo, hi),
  integral = (lo, hi) => tag('msubsup', o('∫'), lo, hi),
  eq = (a, b) => row(a, o('='), b);
const plus = o('+'),
  minus = o('−'),
  times = o('×'),
  t = i('t'),
  f = i('f'),
  x = i('x'),
  y = i('y'),
  k = i('k'),
  j = i('j'),
  nn = i('n'),
  N = i('N'),
  pi = i('π'),
  A = i('A'),
  fs = sub(f, i('s')),
  fc = sub(f, i('c')),
  fm = sub(f, i('m')),
  f1 = sub(f, n(1)),
  f2 = sub(f, n(2)),
  At = sub(A, n(2)),
  twoPi = row(n(2), pi),
  omega = i('ω'),
  xN = row(x, br(nn)),
  er = i('e'),
  log10 = sub(i('log'), n(10)),
  P = i('P'),
  phi = i('φ');
const table = {
  fourier: [
    eq(fun('x', t), row(fun('sin', twoPi, f1, t), plus, At, fun('sin', twoPi, f2, t))),
    eq(row(i('Δ'), f), frac(fs, N)),
    eq(
      row(i('X'), br(k)),
      row(
        sum(row(nn, o('='), n(0)), row(N, minus, n(1))),
        xN,
        sup(er, row(minus, j, twoPi, k, nn, o('/'), N))
      )
    )
  ],
  sampling: [
    row(fs, o('>'), n(2), sub(f, i('max'))),
    eq(
      sub(f, i('alias')),
      abs(row(p(p(f, plus, frac(fs, n(2))), o('mod'), fs), minus, frac(fs, n(2))))
    )
  ],
  filters: [
    eq(i('α'), sup(er, row(minus, frac(row(twoPi, fc), fs)))),
    eq(row(y, br(nn)), row(i('α'), y, br(nn, minus, n(1)), plus, p(n(1), minus, i('α')), xN))
  ],
  convolution: [
    eq(
      row(y, br(nn)),
      row(sum(row(k, o('='), o('−∞')), o('∞')), x, br(k), i('h'), br(nn, minus, k))
    ),
    eq(sub(i('L'), y), row(sub(i('L'), x), plus, sub(i('L'), i('h')), minus, n(1)))
  ],
  modulation: [
    eq(
      sub(x, i('AM')),
      row(br(n(1), plus, i('m'), fun('sin', twoPi, fm, t)), fun('cos', twoPi, fc, t))
    ),
    eq(sub(x, i('FM')), fun('cos', twoPi, fc, t, plus, i('β'), fun('sin', twoPi, fm, t))),
    eq(row(i('Δ'), f), row(i('β'), fm))
  ],
  qam: [
    eq(row(i('E'), br(sup(abs(i('s')), n(2)))), n(1)),
    eq(sup(i('σ'), n(2)), frac(sub(i('N'), n(0)), n(2))),
    eq(i('SER'), frac(sub(N, i('err')), N))
  ],
  sine: [
    eq(fun('x', t), row(A, fun('sin', twoPi, f, t, plus, phi))),
    eq(i('T'), frac(n(1), f)),
    eq(sub(i('V'), i('RMS')), frac(A, sqrt(n(2))))
  ],
  phasor: [
    eq(i('z'), row(A, sup(er, row(j, phi)))),
    eq(i('z'), row(A, p(fun('cos', phi), plus, j, fun('sin', phi))))
  ],
  energy: [
    eq(i('E'), row(integral(n(0), i('T')), sup(abs(fun('x', t)), n(2)), i('d'), t)),
    eq(P, frac(i('E'), i('T'))),
    eq(i('RMS'), sqrt(P))
  ],
  series: [
    eq(
      row(sub(x, N), p(t)),
      row(
        frac(n(4), pi),
        sum(row(k, o('='), n(0)), row(N, minus, n(1))),
        frac(fun('sin', twoPi, p(n(2), k, plus, n(1)), f, t), row(n(2), k, plus, n(1)))
      )
    )
  ],
  window: [
    eq(
      row(i('w'), br(nn)),
      row(
        frac(n(1), n(2)),
        minus,
        frac(n(1), n(2)),
        fun('cos', frac(row(twoPi, nn), row(N, minus, n(1))))
      )
    ),
    eq(row(sub(x, i('w')), br(nn)), row(xN, i('w'), br(nn)))
  ],
  quantization: [
    eq(i('L'), sup(n(2), i('b'))),
    eq(i('Δ'), frac(n(2), row(i('L'), minus, n(1)))),
    eq(i('e'), row(fun('Q', x), minus, x)),
    eq(i('SNR'), row(n(10), log10, p(frac(sub(P, x), sub(P, i('e'))))))
  ],
  fir: [
    eq(
      row(i('h'), br(nn)),
      row(
        i('K'),
        i('w'),
        br(nn),
        frac(row(n(2), fc), fs),
        fun('sinc', frac(row(n(2), fc), fs), p(nn, minus, frac(row(N, minus, n(1)), n(2))))
      )
    ),
    eq(i('τ'), frac(row(N, minus, n(1)), n(2)))
  ],
  correlation: [
    eq(
      row(sub(i('R'), row(x, y)), br(k)),
      row(sum(row(nn, o('='), o('−∞')), o('∞')), x, br(nn, plus, k), y, br(nn))
    ),
    eq(i('τ'), row(i('arg max'), sub(i('R'), row(x, y)), br(k)))
  ],
  polezero: [
    eq(
      fun('H', i('z')),
      frac(
        row(n(1), minus, sub(i('z'), n(0)), sup(i('z'), row(minus, n(1)))),
        row(n(1), minus, sub(i('p'), n(0)), sup(i('z'), row(minus, n(1))))
      )
    ),
    row(abs(sub(i('p'), n(0))), o('<'), n(1))
  ],
  noise: [
    eq(fun('y', nn), row(fun('x', nn), plus, fun('w', nn))),
    eq(i('SNR'), row(n(10), log10, p(frac(sub(P, x), sub(P, i('w'))))))
  ],
  ofdm: [
    eq(fun('x', t), row(sum(row(k, o('='), n(1)), N), fun('cos', twoPi, k, i('Δ'), f, t))),
    eq(i('Δf'), frac(n(1), i('T')))
  ],
  doppler: [eq(sub(f, i('D')), frac(row(n(2), i('v'), fc), i('c'))), eq(i('λ'), frac(i('c'), fc))]
};
export function equations(id) {
  return (table[id] || [])
    .map(
      body => '<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">' + body + '</math>'
    )
    .join('');
}
export const equationIds = Object.keys(table);
