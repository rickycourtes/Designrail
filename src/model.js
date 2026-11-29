// The project as a design system: which files hold tokens, what each token
// resolves to, and every hardcoded design value used outside the token files.
import { literals, COLOR_PROP, lengthCategory, normValue } from './values.js';
import { JS_EXT } from './sources.js';

const ROOTISH = /^(:root|html|:host|\[data-[\w-]+(=["']?[\w-]+["']?)?\]|\.[\w-]*theme[\w-]*|body)(\s*,\s*(:root|html|:host|\[data-[\w-]+(=["']?[\w-]+["']?)?\]|\.[\w-]*theme[\w-]*|body))*$|^(:root|html)(\[[^\]]+\]|\.[\w-]+)+$/;
const KEYWORD = /^(inherit|initial|unset|revert|none|auto|0|transparent|currentcolor|normal)$/i;

export function isTokenFile(file, cfg) {
  if (cfg.tokens.some((t) => file.path === t || file.path.endsWith('/' + t))) return true;
  let defs = 0, all = 0;
  for (const r of file.rules) {
    if (r.origin === 'js-object' || r.origin === 'tailwind') continue;
    for (const d of r.decls) { all++; if (d.prop.startsWith('--') && ROOTISH.test(r.sel ?? '')) defs++; }
  }
  return defs >= 8 && defs / all >= 0.8;
}

// A declaration that carries design (colour, spacing, radius, type, shadow).
export function designSlot(prop) {
  if (prop.startsWith('--')) return null;
  const cat = lengthCategory(prop);
  if (cat === 'space' || cat === 'radius' || cat === 'font-size') return cat;
  if (COLOR_PROP.test(prop) && prop !== 'background-image') return 'color';
  if (prop === 'font-family') return 'font';
  if (prop === 'box-shadow') return 'shadow';
  return null;
}

export function buildModel(project) {
  const { files, cfg } = project;
  const tokenFiles = new Set(files.filter((f) => isTokenFile(f, cfg)).map((f) => f.path));
  const defs = new Map();
  const uses = new Map();
  const runtime = new Set(cfg.runtimeTokens);
  const occ = [];
  const decls = [];
  let slots = 0, tokenized = 0, neutral = 0;
  const slotsBy = {};

  for (const f of files) {
    const inTokens = tokenFiles.has(f.path);
    for (const name of f.runtime) runtime.add(name);
    // A var() in a plain JS file may be a string in a test or a tool: it
    // counts as a read (unused) but never fails unresolved or primitive-direct.
    const js = JS_EXT.test(f.path);
    for (const [name, line, fallback, quoted] of f.uses) {
      if (!uses.has(name)) uses.set(name, []);
      uses.get(name).push({ file: f.path, line, inTokens, js: js || Boolean(quoted), fallback: Boolean(fallback) });
    }
    for (const r of f.rules) {
      if (r.sel === '@font-face') continue;
      for (const d of r.decls) {
        if (d.prop.startsWith('--')) {
          if (!defs.has(d.prop)) defs.set(d.prop, []);
          defs.get(d.prop).push({ value: d.value, file: f.path, line: d.line, sel: r.sel, media: r.media, inTokens });
        }
        if (inTokens) continue;
        if (d.ignored) continue;
        decls.push({ file: f.path, rule: r, d });
        const slot = designSlot(d.prop);
        const lits = literals(d.prop, d.value);
        // A value counts only when it carries a design value of the
        // property's kind, as a literal or a var(): `margin: 0 auto` has no
        // length and `text-decoration: underline` no colour.
        const own = slot ? lits.filter((l) => slotOf(l) === slot) : [];
        const reads = /var\(/.test(d.value);
        // A size may be one the parser leaves out (22.5%, a 1px hairline): any non-zero number counts.
        const sized = slot && slot !== 'color' && slot !== 'font' && /(^|[^\w.-])(?!0*\.?0+(?![\d.]))\d*\.?\d+/.test(d.value.replace(/var\([^)]*\)/g, ''));
        const counts = slot && !KEYWORD.test(d.value.trim()) && (own.length || reads || sized);
        if (counts) {
          slots++;
          slotsBy[slot] = (slotsBy[slot] ?? 0) + 1;
          if (!own.length && reads) tokenized++;
        } else if (slot) neutral++;
        for (const lit of lits) occ.push({ counted: Boolean(counts) && own.includes(lit), file: f.path, line: d.line, sel: r.sel, media: r.media, origin: r.origin, prop: d.prop, value: d.value, vstart: d.vstart, lit });
      }
    }
  }

  // The foundation underneath: its tokens resolve the project's var()s, its
  // parts' reads count as reads, and none of it is audited as project code.
  for (const f of project.foundation?.files ?? []) {
    const inTokens = /tokens\.css$/.test(f.path);
    for (const [name, line] of f.uses) {
      if (!uses.has(name)) uses.set(name, []);
      uses.get(name).push({ file: f.path, line, inTokens, external: true });
    }
    for (const r of f.rules) for (const d of r.decls) if (d.prop.startsWith('--')) {
      if (!defs.has(d.prop)) defs.set(d.prop, []);
      defs.get(d.prop).push({ value: d.value, file: f.path, line: d.line, sel: r.sel, media: r.media, inTokens, external: true });
    }
  }

  const resolve = (name, seen = new Set()) => {
    if (seen.has(name)) return { value: null, chain: [...seen, name], cycle: true };
    seen.add(name);
    const d = pickDef(defs.get(name));
    if (!d) return { value: null, chain: [...seen], missing: name };
    const m = /^var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)$/.exec(d.value.trim());
    if (m) {
      const r = resolve(m[1], seen);
      return r.value == null && m[2] ? { value: m[2].trim(), chain: r.chain } : r;
    }
    // Substitute inner var()s for a computed-ish value (color-mix, calc).
    const value = d.value.replace(/var\(\s*(--[\w-]+)\s*(?:,[^)]*)?\)/g, (all, n) => resolve(n, new Set(seen)).value ?? all);
    return { value, chain: [...seen], def: d };
  };

  return { ...project, tokenFiles, defs, uses, runtime, occ, decls, slots, slotsBy, tokenized, neutral, resolve };
}

// The definition that wins on :root: the project's own over the foundation's
// (its tokens are layered, the project's are not), a token file's over a
// part's local knob.
export function pickDef(list = []) {
  const order = [(x) => !x.external && x.inTokens && /^(:root|html)$/.test(x.sel ?? ''), (x) => !x.external && x.inTokens,
    (x) => x.inTokens && /^(:root|html)$/.test(x.sel ?? ''), (x) => x.inTokens, () => true];
  for (const ok of order) { const d = list.find(ok); if (d) return d; }
  return undefined;
}

export function slotOf(lit) {
  if (lit.kind === 'color') return 'color';
  if (lit.kind === 'length') return lit.cat;
  if (lit.kind === 'font') return 'font';
  if (lit.kind === 'shadow') return 'shadow';
  return lit.cat;
}

// A rule's declarations as one comparable set (custom props and exempted ones left out).
export function declSet(rule, colorMap = null) {
  const norm = (v) => { const n = normValue(v); return colorMap ? n.replace(/#[0-9a-f]{6,8}\b/g, (h) => colorMap.get(h) ?? h) : n; };
  return [...new Set(rule.decls.filter((d) => !d.prop.startsWith('--') && !d.ignored).map((d) => `${d.prop}:${norm(d.value)}`))].sort();
}
