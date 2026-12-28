// Small, deterministic MathML renderer for our trusted formula strings.
// Braced groups support fractions, roots, summation limits and scripts.
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const node = (tag, ...children) => '<' + tag + '>' + children.join('') + '</' + tag + '>';
const functions = [
  'sinon',
  'sqrt',
  'frac',
  'sum',
  'sin',
  'cos',
  'exp',
  'abs',
  'round',
  'floor',
  'arg max',
  'mod',
  'si'
];
export function mathSource(src) {
  let pos = 0;
  function group() {
    if (src[pos] === '{') {
      pos++;
      const content = sequence('}');
      if (src[pos] === '}') pos++;
      return node('mrow', content);
    }
    return atom();
  }
  function atom() {
    const c = src[pos];
    if (!c) return '';
    for (const name of functions) {
      if (src.startsWith(name, pos)) {
        pos += name.length;
        if (name === 'frac') return node('mfrac', group(), group());
        if (name === 'sqrt') return node('msqrt', group());
        if (name === 'sum') return node('munderover', node('mo', '∑'), group(), group());
        if (name === 'si' || name === 'sinon') return node('mtext', escape(' ' + name + ' '));
        return node('mi', escape(name));
      }
    }
    if (c === '{') return group();
    if (/[0-9]/.test(c)) {
      let s = '';
      while (pos < src.length && /[0-9.]/.test(src[pos])) s += src[pos++];
      return node('mn', s);
    }
    pos++;
    if (/[=+−\-×⋅/<>≤≥≈⊕∞()\[\]|,:]/.test(c)) return node('mo', escape(c));
    if (/\s/.test(c)) return '<mspace width="0.14em"/>';
    return node('mi', escape(c));
  }
  function sequence(end) {
    let out = '';
    while (pos < src.length && src[pos] !== end) {
      let start = pos,
        base = atom();
      if (pos === start) {
        pos++;
        continue;
      }
      let sub = null,
        sup = null;
      while (src[pos] === '_' || src[pos] === '^') {
        const op = src[pos++];
        const value = group();
        if (op === '_') sub = value;
        else sup = value;
      }
      if (sub && sup) base = node('msubsup', base, sub, sup);
      else if (sub) base = node('msub', base, sub);
      else if (sup) base = node('msup', base, sup);
      out += base;
    }
    return out;
  }
  return (
    '<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">' +
    node('mrow', sequence('\0')) +
    '</math>'
  );
}
