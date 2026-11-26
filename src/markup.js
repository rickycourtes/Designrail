// Markup → element trees → fingerprints of every subtree, so the same
// structure drawn in two places shows up as one candidate component.
// Reads HTML, Vue/Svelte/Astro templates and JSX. Pure: no fs.

const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const SKIP = new Set(['html', 'head', 'body', 'template', 'slot', 'script', 'style', 'svg', 'path', 'g', 'circle', 'rect', 'line', 'polyline', 'polygon', 'defs', 'use', 'symbol']);
const blank = (s) => s.replace(/[^\n]/g, ' ');

// FNV-1a, 32-bit, as base36: short stable keys for the cache.
export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

const lineAt = (starts, i) => {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= i) lo = mid; else hi = mid - 1; }
  return lo + 1;
};

function classesOf(attrs) {
  const out = [];
  for (const m of attrs.matchAll(/\b(?:class|className)\s*=\s*(?:(["'])([^"']*)\1|\{\s*(["'`])([^"'`]*)\3\s*\}|\{([^}]*)\})/g)) {
    const s = m[2] ?? m[4] ?? (m[5] ? [...m[5].matchAll(/(["'`])([^"'`]*)\1/g)].map((x) => x[2]).join(' ') : '');
    for (const c of s.split(/\s+/)) if (c && !c.includes('${') && !/[{}<>]/.test(c)) out.push(c);
  }
  return [...new Set(out)].sort();
}

export function markupTrees(text, starts, path) {
  const isJs = /\.(m?[jt]sx?|cjs)$/.test(path);
  let src = text.replace(/<!--[\s\S]*?-->/g, blank);
  if (!isJs) src = src.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, blank);
  else src = src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, blank);

  const root = { tag: '#root', classes: [], children: [], line: 0 };
  const stack = [root];
  const tagRe = /<(\/?)([A-Za-z][\w.:-]*)/g;
  let m;
  while ((m = tagRe.exec(src))) {
    if (isJs && !m[1]) {
      // `<` after a value is a comparison or a generic, not JSX.
      const before = src.slice(Math.max(0, m.index - 12), m.index);
      if (/[\w)\].$]\s*$/.test(before) && !/\breturn\s*$/.test(before)) continue;
    }
    let i = m.index + m[0].length, depth = 0, quote = '';
    for (; i < src.length; i++) {
      const c = src[i];
      if (quote) { if (c === quote) quote = ''; continue; }
      if (c === '"' || c === "'" || (c === '`' && isJs)) quote = c;
      else if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth <= 0) break;
      else if (c === '<' && depth <= 0 && !isJs) break;
    }
    const attrs = src.slice(m.index + m[0].length, i);
    tagRe.lastIndex = i;
    const tag = m[2].toLowerCase() === m[2] ? m[2] : m[2]; // keep case: <Card> is a component
    const lower = tag.toLowerCase();
    if (m[1]) {
      for (let k = stack.length - 1; k > 0; k--) if (stack[k].tag === tag) { stack.length = k; break; }
      continue;
    }
    if (SKIP.has(lower)) continue;
    const node = { tag, classes: classesOf(attrs), children: [], line: lineAt(starts, m.index), parent: stack[stack.length - 1] };
    node.parent.children.push(node);
    if (!(attrs.trimEnd().endsWith('/') || VOID.has(lower))) stack.push(node);
  }

  const out = [];
  const index = new Map();
  (function visit(n) {
    n.children.forEach(visit);
    if (n === root) return;
    const kids = n.children;
    n.size = 1 + kids.reduce((a, k) => a + k.size, 0);
    n.exact = `${n.tag}${n.classes.map((c) => '.' + c).join('')}(${kids.map((k) => k.exact).join(',')})`;
    n.shape = `${n.tag}(${kids.map((k) => k.shape).join(',')})`;
  })(root);
  (function emit(n, parent) {
    for (const k of n.children) {
      let me = parent;
      if (k.size >= 3) {
        me = out.length;
        index.set(k, me);
        const label = `${k.tag}${k.classes.slice(0, 2).map((c) => '.' + c).join('')}`;
        out.push({ e: hash(k.exact), s: hash(k.shape), size: k.size, line: k.line, label, kids: k.children.map((c) => c.tag + (c.classes[0] ? '.' + c.classes[0] : '')).slice(0, 4).join(', '), p: parent, cls: k.classes.length > 0 });
      }
      emit(k, me);
    }
  })(root, -1);
  return out;
}
