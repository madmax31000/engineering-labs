// Small, deterministic MathML renderer for our trusted formula strings.
// Braced groups support fractions, roots, summation limits and scripts.
// abs(...) renders |...|; text{fr|en} renders upright text in the page language;
// the keywords si / sinon render as "if" / "otherwise" in English.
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
const WORDS = { si: ['si', 'if'], sinon: ['sinon', 'otherwise'] };
/** Index of the bracket closing the one at `open`, or -1. */
function closing(src, open, a, b) {
  for (let depth = 0, i = open; i < src.length; i++) {
    if (src[i] === a) depth++;
    else if (src[i] === b && --depth === 0) return i;
  }
  return -1;
}
export function mathSource(src, lang = 'fr') {
  return (
    '<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">' +
    node('mrow', parse(src, lang)) +
    '</math>'
  );
}
function parse(src, lang) {
  const en = lang === 'en';
  let pos = 0;
  // Words in formulas: MathML renderers trim spaces inside <mtext>, so the
  // spacing around "si", "if", "otherwise"… is given by explicit <mspace>.
  const word = w =>
    '<mspace width="0.4em"/>' + node('mtext', escape(w.trim())) + '<mspace width="0.4em"/>';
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
    if (src.startsWith('text{', pos)) {
      const end = closing(src, pos + 4, '{', '}'),
        [fr, english = fr] = src.slice(pos + 5, end).split('|');
      pos = end + 1;
      return word(en ? english : fr);
    }
    if (src.startsWith('abs(', pos)) {
      const end = closing(src, pos + 3, '(', ')'),
        inner = parse(src.slice(pos + 4, end), lang);
      pos = end + 1;
      return node('mrow', node('mo', '|'), inner, node('mo', '|'));
    }
    for (const name of functions) {
      if (src.startsWith(name, pos)) {
        pos += name.length;
        if (name === 'frac') return node('mfrac', group(), group());
        if (name === 'sqrt') return node('msqrt', group());
        if (name === 'sum') return node('munderover', node('mo', '∑'), group(), group());
        if (name === 'si' || name === 'sinon') return word(WORDS[name][en ? 1 : 0]);
        return node('mi', escape(name));
      }
    }
    // \{ and \} are literal braces (e.g. the Hilbert operator H\{x\}).
    if (c === '\\' && (src[pos + 1] === '{' || src[pos + 1] === '}')) {
      pos += 2;
      return node('mo', src[pos - 1]);
    }
    if (c === '{') return group();
    if (/[0-9]/.test(c)) {
      let s = '';
      while (pos < src.length && /[0-9.]/.test(src[pos])) s += src[pos++];
      return node('mn', s);
    }
    pos++;
    if (/[=+−\-×⋅/<>≤≥≈⊕∞()[\]|,:⇒∓±→≠]/.test(c)) return node('mo', escape(c));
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
  return sequence('\0');
}
