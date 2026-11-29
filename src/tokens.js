// Every token the token files define, resolved to what it finally is, with
// the facts `fix`, `check`, `trace` and `specimens` match on.
import { parseColor, colorFacts, normShadow, lengthCategory } from './values.js';
import { roleOfName, CONTRACT } from './contract.js';
import { pickDef } from './model.js';

// A length token's scale, from its name when the name says it: a control
// height is a size, never a spacing step, however it is read.
const nameCat = (n) => (/space|gap|pad|margin|inset|gutter|spacing/.test(n) ? 'space' : /radius|(^|-)round(ed)?(-|$)|corner/.test(n) ? 'radius'
  : /control|icon|avatar|(^|-)(box|tap|target|thumb)(-|$)/.test(n) ? 'size' : /font-size|text-size|(^--)(size|fs|type)-|-size-?\d/.test(n) ? 'font-size'
  : /(^|-)(size|height|width|[hw])(-|$)/.test(n) ? 'size' : null);
export const firstFamily = (stack) => stack.split(',')[0].trim().replace(/^['"]|['"]$/g, '').toLowerCase();

export function tokenIndex(model) {
  // Which property each token ends up in, followed up through semantic aliases.
  const usedIn = new Map();
  const bump = (name, cat) => { if (!usedIn.has(name)) usedIn.set(name, {}); const c = usedIn.get(name); c[cat] = (c[cat] ?? 0) + 1; };
  for (const { d } of model.decls) {
    const cat = lengthCategory(d.prop);
    if (!cat) continue;
    for (const m of d.value.matchAll(/var\(\s*(--[\w-]+)/g)) {
      bump(m[1], cat);
      for (const n of model.resolve(m[1]).chain ?? []) if (n !== m[1]) bump(n, cat);
    }
  }
  const list = [];
  for (const [name, ds] of model.defs) {
    const d = pickDef(ds);
    if (!d?.inTokens) continue;
    const r = model.resolve(name);
    const value = (r.value ?? '').trim();
    const t = { name, raw: d.value, value, file: d.file, line: d.line, external: Boolean(d.external), semantic: /var\(/.test(d.value), role: roleOfName(name), chain: r.chain };
    const c = parseColor(value);
    if (c) t.color = colorFacts(c.hex);
    const len = /^(-?\d*\.?\d+)(px|rem)$/.exec(value);
    if (len) {
      t.px = len[2] === 'px' ? parseFloat(len[1]) : parseFloat(len[1]) * 16;
      const u = usedIn.get(name);
      t.cat = nameCat(name) ?? (u ? Object.entries(u).sort((a, b) => b[1] - a[1])[0][0] : null);
    }
    if (/\d+px/.test(value) && /(#|rgb|hsl|oklch|inset|\d+px\s+-?\d+px)/.test(value) && /shadow|elev|depth/.test(name)) t.shadow = normShadow(value);
    if (/font|family|face|typeface/.test(name) && !/size|weight|track|leading|line/.test(name) && /[a-z]/i.test(value) && !len) t.font = firstFamily(value);
    const ms = /^(\d*\.?\d+)(ms|s)$/.exec(value);
    if (ms) t.ms = ms[2] === 's' ? parseFloat(ms[1]) * 1000 : parseFloat(ms[1]);
    list.push(t);
  }
  return list;
}

// Primitive: a token holding a literal, read by semantic tokens. A project with
// no semantic layer has no primitives in this sense (everything is the API).
// A literal token counts as a primitive when it is a foundation literal or
// lives in a primitives file. A project with no primitives file has only
// its literals that another token is built on. A contract name is always
// API, never primitive. With a primitives file, a literal in the semantic
// file that other tokens compose (`--safe-t`, `--icon-stroke`) is API.
export function primitivesOf(tokens) {
  if (!tokens.some((t) => t.semantic)) return new Set();
  const api = new Set(CONTRACT.map((c) => c.name));
  const isPrimFile = (t) => !t.external && /primitive/i.test(t.file);
  const split = tokens.some(isPrimFile);
  const read = new Set(tokens.filter((t) => t.semantic).flatMap((t) => [...t.raw.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1])));
  // The foundation's own literals (--gray-950, --blue-500) are its primitives.
  return new Set(tokens.filter((t) => !t.semantic && !api.has(t.name) && (t.external || isPrimFile(t) || (!split && read.has(t.name)))).map((t) => t.name));
}
