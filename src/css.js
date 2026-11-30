// A small, forgiving CSS reader: rules, nesting (SCSS, Less, native) and
// at-rules, every declaration with its value's offsets in the source so `fix`
// can rewrite it in place. Pure: no fs. Never throws on bad input.

// Comments become spaces (offsets kept). `//` line comments only where the
// dialect has them, never inside a string or url().
export function blankComments(text, lineComments = false) {
  let out = '';
  let i = 0;
  let quote = '';
  while (i < text.length) {
    const c = text[i];
    if (quote) {
      out += c;
      if (c === '\\') { out += text[i + 1] ?? ''; i += 2; continue; }
      if (c === quote || c === '\n') quote = '';
      i++;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; out += c; i++; continue; }
    if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end < 0 ? text.length : end + 2;
      out += text.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop;
      continue;
    }
    if (lineComments && c === '/' && text[i + 1] === '/' && !/url\(\s*['"]?[\w.:-]*$/i.test(text.slice(Math.max(0, i - 40), i)) && text[i - 1] !== ':') {
      const end = text.indexOf('\n', i);
      const stop = end < 0 ? text.length : end;
      out += ' '.repeat(stop - i);
      i = stop;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

// `/* designrail-ignore */` or `/* measured */` inside a value exempts that declaration.
export const EXEMPT = /\/\*[^]*?(designrail-ignore|\bmeasured\b)[^]*?\*\//;
// `/* designrail-ignore: reason */` on its own inside a block (not in a value)
// exempts the whole block from the technique rules, which judge a block, not
// one value. The reason is kept: an ignore without one doesn't count there.
const BLOCK_EXEMPT = /\/\*\s*designrail-ignore\b\s*:?\s*([^]*?)\s*\*\//;

export const splitTop = (s) => {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) { parts.push(s.slice(start, i)); start = i + 1; }
  }
  parts.push(s.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
};

function resolveSelector(child, parent) {
  const kids = splitTop(child.replace(/\s+/g, ' '));
  if (!parent) return kids.join(', ');
  const parents = splitTop(parent);
  return parents.flatMap((p) => kids.map((k) => (k.includes('&') ? k.replace(/&/g, p) : `${p} ${k}`))).join(', ');
}

const lineAt = (lines, i) => {
  let lo = 0, hi = lines.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lines[mid] <= i) lo = mid; else hi = mid - 1; }
  return lo + 1;
};

export function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  return starts;
}

// → { rules: [{ sel, media, line, decls: [{ prop, value, line, vstart, vend }] }], media: [query] }
// `base` shifts every offset (CSS embedded in a larger file); `inline` reads a
// bare declaration list (style="", css`` bodies) as one rule named `inline`.
export function parseCss(text, { base = 0, starts, lineComments = false, inline = null } = {}) {
  const bare = blankComments(text, lineComments);
  starts ??= lineStarts(text);
  const at = (i) => lineAt(starts, i + base);
  const rules = [];
  const stack = [{ sel: inline, media: [], rule: null }];
  const top = () => stack[stack.length - 1];
  const ruleOf = (ctx) => {
    if (!ctx.rule && ctx.sel) { ctx.rule = { sel: ctx.sel, media: ctx.media.join(' and ') || null, line: ctx.line ?? at(0), start: ctx.start ?? base, decls: [] }; rules.push(ctx.rule); }
    return ctx.rule;
  };
  let start = 0, depth = 0, quote = '';

  const statement = (end) => {
    const raw = bare.slice(start, end);
    const m = /^(\s*)(-?-?[a-zA-Z][\w-]*|--[\w-]+)(\s*):/.exec(raw);
    if (m && top().sel && !/^\s*@/.test(raw)) {
      const lead = BLOCK_EXEMPT.exec(text.slice(start, start + m[1].length));
      if (lead) ruleOf(top()).ignore = { reason: lead[1].trim() };
      const colon = m[0].length;
      let vs = start + colon, ve = end;
      while (vs < ve && /\s/.test(bare[vs])) vs++;
      while (ve > vs && /\s/.test(bare[ve - 1])) ve--;
      let value = text.slice(vs, ve);
      const imp = /\s*!important\s*$/i.exec(bare.slice(vs, ve));
      if (imp) { ve -= imp[0].length; value = text.slice(vs, ve); }
      if (!value) return;
      const d = { prop: m[2].toLowerCase(), value, line: at(start + m[1].length), pstart: start + m[1].length + base, vstart: vs + base, vend: ve + base };
      if (imp) d.important = true;
      // An exemption comment inside the value (blanked above, so read from the source).
      if (EXEMPT.test(text.slice(start + colon, end))) d.ignored = true;
      ruleOf(top()).decls.push(d);
    }
  };

  for (let i = 0; i < bare.length; i++) {
    const c = bare[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === '(') { depth++; continue; }
    if (c === ')') { depth = Math.max(0, depth - 1); continue; }
    if (depth) continue;
    if (c === ';') { statement(i); start = i + 1; }
    else if (c === '{') {
      const header = bare.slice(start, i).trim().replace(/\s+/g, ' ');
      const parent = top();
      const lead = start + (bare.slice(start, i).length - bare.slice(start, i).trimStart().length);
      if (header.startsWith('@')) {
        const media = /^@(media|container|supports|layer)\b/.test(header) ? [...parent.media, header] : parent.media;
        // @keyframes, @font-face and the like hold no selectors of ours.
        const sel = /^@(media|container|supports|layer|scope)\b/.test(header) ? parent.sel : /^@font-face/.test(header) ? '@font-face' : null;
        stack.push({ sel, media, rule: null, line: at(lead), skip: !sel && !/^@(media|container|supports|layer)/.test(header) });
      } else if (parent.skip) {
        stack.push({ sel: null, media: parent.media, rule: null, skip: true });
      } else {
        stack.push({ sel: resolveSelector(header, parent.sel === inline ? null : parent.sel) || inline, media: parent.media, rule: null, line: at(lead), start: lead + base });
      }
      start = i + 1;
    } else if (c === '}') {
      statement(i);
      if (stack.length > 1) { const ctx = stack.pop(); if (ctx.rule) { ctx.rule.end = i + 1 + base; ctx.rule.open = bare.indexOf('{', ctx.start - base) + base; } }
      start = i + 1;
    }
  }
  statement(bare.length);
  return { rules };
}
