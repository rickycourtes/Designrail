// Fix: rewrite hardcoded design values as the tokens that hold them. A diff by
// default; `--write` applies it. Colours pick the semantic token whose job
// matches the property (a background gets --surface, not --text), lengths the
// scale step that equals them, or with --snap the one within `snap` px.
import fs from 'node:fs';
import path from 'node:path';
import { colorDistance, colorFacts } from './values.js';
import { roleOfProp } from './contract.js';
import { tokenIndex, firstFamily, primitivesOf } from './tokens.js';

export function matcher(model, { snap = false } = {}) {
  const allowed = (t) => model.cfg.allowPrimitives.some((p) => t.name.startsWith(p));
  // Every value fix writes lands outside token files: with semanticOnly, never
  // a primitive there (allowPrimitives aside), or fix makes primitive-direct hits.
  const all = tokenIndex(model);
  const prims = model.cfg.semanticOnly ? primitivesOf(all) : new Set();
  const tokens = all.filter((t) => !prims.has(t.name) || allowed(t));
  const pick = (o) => {
    const { lit, prop } = o;
    if (lit.kind === 'color') {
      const role = roleOfProp(prop);
      const facts = colorFactsOf(lit.hex);
      const c = tokens.filter((t) => t.color).map((t) => ({ t, d: colorDistance(t.color, facts) }))
        .filter((x) => x.d < model.cfg.colorTolerance)
        .map((x) => ({ ...x, pen: !x.t.semantic ? 2 : x.t.role === role ? 0 : x.t.role === 'any' ? 1 : 9 }))
        .filter((x) => x.pen < 9)
        .sort((a, b) => ((b.d < 0.002) - (a.d < 0.002)) || a.pen - b.pen || a.d - b.d);
      return c[0] && { token: c[0].t, exact: c[0].d < 0.002 };
    }
    if (lit.kind === 'length' && ['space', 'radius', 'font-size'].includes(lit.cat) && lit.unit !== 'em') {
      const px = Math.abs(lit.px);
      const c = tokens.filter((t) => t.px != null && t.cat === lit.cat && t.px > 0)
        .map((t) => ({ t, d: Math.abs(t.px - px) }))
        .filter((x) => x.d < 0.01 || (snap && x.d <= model.cfg.snap))
        .sort((a, b) => a.d - b.d || (allowed(b.t) - allowed(a.t)) || (b.t.semantic - a.t.semantic));
      return c[0] && { token: c[0].t, exact: c[0].d < 0.01, negative: lit.px < 0 };
    }
    if (lit.kind === 'font') {
      const fam = firstFamily(lit.raw);
      const c = tokens.filter((t) => t.font === fam).sort((a, b) => b.semantic - a.semantic);
      return c[0] && { token: c[0], exact: true };
    }
    if (lit.kind === 'shadow') {
      const c = tokens.filter((t) => t.shadow === lit.norm).sort((a, b) => b.semantic - a.semantic);
      return c[0] && { token: c[0], exact: true };
    }
    if (lit.kind === 'time') {
      const c = tokens.filter((t) => t.ms === lit.ms && /duration|time|speed/.test(t.name)).sort((a, b) => b.semantic - a.semantic);
      return c[0] && { token: c[0], exact: true };
    }
    return null;
  };
  return { tokens, pick };
}

const factsCache = new Map();
function colorFactsOf(hex) {
  if (!factsCache.has(hex)) factsCache.set(hex, colorFacts(hex));
  return factsCache.get(hex);
}

export function planFix(model, opts = {}) {
  const { pick, tokens } = matcher(model, opts);
  const edits = new Map();
  const missed = {};
  for (const o of model.occ) {
    if (o.prop.startsWith('--') && o.lit.kind !== 'color') continue;
    if (!['color', 'length', 'font', 'shadow', 'time'].includes(o.lit.kind)) continue;
    if (o.lit.kind === 'length' && !['space', 'radius', 'font-size'].includes(o.lit.cat)) continue;
    const m = pick(o);
    if (!m) { const k = o.lit.kind === 'length' ? o.lit.cat : o.lit.kind; missed[k] ??= new Map(); missed[k].set(o.lit.hex ?? o.lit.raw, (missed[k].get(o.lit.hex ?? o.lit.raw) ?? 0) + 1); continue; }
    const ref = `var(${m.token.name})`;
    const js = o.origin === 'js-object' ? findDecl(model, o) : null;
    let start, end, text;
    if (js?.js === 'number') { start = js.vstart; end = js.vend; text = `'${m.negative ? `calc(${ref} * -1)` : ref}'`; }
    else { start = o.vstart + o.lit.at; end = start + o.lit.raw.length; text = m.negative ? `calc(${ref} * -1)` : ref; }
    if (!edits.has(o.file)) edits.set(o.file, []);
    edits.get(o.file).push({ start, end, text, from: o.lit.raw, line: o.line, exact: m.exact, token: m.token.name });
  }
  for (const [f, list] of edits) {
    list.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const kept = [];
    for (const e of list) if (!kept.length || e.start >= kept[kept.length - 1].end) kept.push(e);
    edits.set(f, kept);
  }
  return { edits, missed, tokens: tokens.length };
}

function findDecl(model, o) {
  const f = model.files.find((x) => x.path === o.file);
  for (const r of f.rules) for (const d of r.decls) if (d.vstart === o.vstart) return d;
  return null;
}

export function applyFix(root, edits) {
  let n = 0;
  for (const [file, list] of edits) {
    const p = path.join(root, file);
    let text = fs.readFileSync(p, 'utf8');
    for (const e of [...list].sort((a, b) => b.start - a.start)) {
      if (text.slice(e.start, e.end) !== e.from && !(text.slice(e.start, e.end) + 'px' === e.from)) continue;
      text = text.slice(0, e.start) + e.text + text.slice(e.end);
      n++;
    }
    fs.writeFileSync(p, text);
  }
  return n;
}
