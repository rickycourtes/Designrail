// Audit: how much design is hardcoded, how far values sprawl, which rule
// blocks and markup repeat, and which parts are drawn more than one way.
import { colorFacts, colorDistance } from './values.js';
import { declSet } from './model.js';
import { inParts, isSpecimen } from './project.js';
import { techniqueHits, stateTable } from './technique.js';
import { foundationClasses } from './check.js';
import { uncheckedRules } from './rules.js';

const STYLE_ORIGINS = new Set(['css', 'style', 'css-in-js']);

// Greedy clustering, most-used first: each value joins the first centre within `close`.
export function cluster(items, close) {
  const sorted = [...items].sort((a, b) => b.count - a.count);
  const groups = [];
  for (const it of sorted) {
    const g = groups.find((g) => close(g.centre, it));
    if (g) { g.members.push(it); g.count += it.count; } else groups.push({ centre: it, members: [it], count: it.count });
  }
  return groups;
}

function tally(occ, pick) {
  const m = new Map();
  for (const o of occ) {
    const k = pick(o);
    if (k == null) continue;
    if (!m.has(k)) m.set(k, { value: k, count: 0, files: new Set(), props: {}, at: [] });
    const e = m.get(k);
    e.count++;
    e.files.add(o.file);
    e.props[o.prop] = (e.props[o.prop] ?? 0) + 1;
    if (e.at.length < 5) e.at.push(`${o.file}:${o.line}`);
  }
  return [...m.values()].sort((a, b) => b.count - a.count);
}

export function colorsOf(model) {
  const items = tally(model.occ.filter((o) => o.lit.kind === 'color'), (o) => o.lit.hex);
  for (const it of items) it.facts = colorFacts(it.value);
  const groups = cluster(items, (a, b) => colorDistance(a.facts, b.facts) < model.cfg.colorTolerance);
  return { items, groups, near: groups.filter((g) => g.members.length > 1) };
}

export function scaleOf(model, cat) {
  const items = tally(model.occ.filter((o) => o.lit.kind === 'length' && o.lit.cat === cat), (o) => Math.abs(o.lit.px));
  const grid = cat === 'font-size' ? 1 : model.cfg.grid;
  const offGrid = items.filter((i) => i.value % grid !== 0 && !(cat === 'radius' && i.value >= 500));
  const groups = cluster(items, (a, b) => Math.abs(a.value - b.value) <= model.cfg.snap);
  return { items, offGrid, near: groups.filter((g) => g.members.length > 1), grid };
}

// Rules that only show, hide or move a part: app state, not a look to share.
const STATE = /^(display|visibility|opacity|pointer-events|transition(-[\w-]+)?|transform|z-index|cursor)$/;
const IGNORE_SEL = /^(@font-face|style@|css@|styled@|keyframes@|createGlobalStyle@|injectGlobal@)/;

// Selectors that differ only by vendor pseudo-elements (::-webkit-slider-thumb,
// ::-moz-range-thumb, ::placeholder) cannot share one selector list: a browser
// drops the whole list over the one it does not know.
const VENDOR = /::?-(webkit|moz|ms|o)-[\w-]+/;
const pseudoless = (sel) => sel.replace(/::?-(webkit|moz|ms|o)-[\w-]+|::[\w-]+/g, '::*').replace(/\s+/g, ' ');
export const unmergeable = (a, b) => a.sel !== b.sel && (VENDOR.test(a.sel) || VENDOR.test(b.sel)) && pseudoless(a.sel) === pseudoless(b.sel);

export function duplicateBlocks(model, colors = colorsOf(model)) {
  // The copy-paste floor: rules must share this many declarations to count.
  const min = Math.max(2, model.cfg.duplicates?.minDeclarations ?? 3);
  const colorMap = new Map();
  for (const g of colors.groups) for (const m of g.members) colorMap.set(m.value, g.centre.value);
  const rules = [];
  for (const f of model.files) {
    if (model.tokenFiles.has(f.path)) continue;
    for (const r of f.rules) {
      if (!STYLE_ORIGINS.has(r.origin) || !r.sel || IGNORE_SEL.test(r.sel)) continue;
      if (r.decls.every((d) => STATE.test(d.prop) || d.prop.startsWith('--'))) continue;
      const set = declSet(r, colorMap);
      // Below `min` declarations two rules agreeing is a coincidence (two token
      // reads make a type role), not a copied block; a 2 floor still leaves state
      // rules (:hover, :focus…) out at two.
      if (set.length >= Math.max(3, min) || (min <= 2 && set.length === 2 && !/:(?!:)/.test(r.sel.replace(/:(is|where|not|has)\(/g, '')))) rules.push({ file: f.path, sel: r.sel, line: r.line, media: r.media, set });
    }
  }
  const exact = new Map();
  for (const r of rules) {
    const k = (r.media ?? '') + '|' + r.set.join(';');
    if (!exact.has(k)) exact.set(k, []);
    exact.get(k).push(r);
  }
  // A group counts when two of its rules could be one: another selector or file, and not vendor twins.
  const mergeable = (g) => g.some((a, i) => g.some((b, j) => j > i && (a.file !== b.file || a.sel !== b.sel) && !unmergeable(a, b)));
  const groups = [...exact.values()].filter((g) => g.length > 1 && mergeable(g))
    .map((g) => ({ rules: g, decls: g[0].set })).sort((a, b) => b.rules.length * b.decls.length - a.rules.length * a.decls.length);
  const inExact = new Set(groups.flatMap((g) => g.rules));

  // Near duplicates: rules that share most declarations. An inverted index on
  // each declaration (common ones like display:flex skipped) finds candidates.
  const index = new Map();
  rules.forEach((r, i) => r.set.forEach((d) => { if (!index.has(d)) index.set(d, []); index.get(d).push(i); }));
  const near = [];
  const rep = new Map();
  for (const g of groups) for (const r of g.rules) rep.set(r, g.rules[0]);
  const seenPair = new Set();
  rules.forEach((r, i) => {
    const counts = new Map();
    for (const d of r.set) {
      const list = index.get(d);
      if (list.length > 40) continue;
      for (const j of list) if (j > i) counts.set(j, (counts.get(j) ?? 0) + 1);
    }
    for (const [j, shared] of counts) {
      const o = rules[j];
      if (o.sel === r.sel || unmergeable(r, o)) continue;
      if (inExact.has(r) && inExact.has(o) && r.set.join() === o.set.join()) continue;
      const jac = shared / (r.set.length + o.set.length - shared);
      const pair = [rep.get(r) ?? r, rep.get(o) ?? o];
      const pk = rules.indexOf(pair[0]) + ':' + rules.indexOf(pair[1]);
      if (pair[0] === pair[1] || seenPair.has(pk)) continue;
      if (shared >= Math.max(3, min) && r.set.length >= 3 && o.set.length >= 3 && jac >= 0.6 && seenPair.add(pk)) near.push({ a: r, b: o, shared, similarity: jac, diff: [...r.set.filter((d) => !o.set.includes(d)), ...o.set.filter((d) => !r.set.includes(d))] });
    }
  });
  near.sort((x, y) => y.similarity * y.shared - x.similarity * x.shared);
  return { groups, near, rules: rules.length, duplicated: inExact.size };
}

// Parts by role, found from class names: the same part drawn as different families.
export const ROLES = {
  button: /^(btn|button|cta)$/,
  field: /^(input|field|textfield|textbox|textarea|select)$/,
  card: /^(card|panel|tile)$/,
  pill: /^(badge|pill|chip|tag)$/,
  dialog: /^(modal|dialog|sheet|drawer|lightbox)$/,
  toast: /^(toast|snackbar|alert|notice|flash|banner)$/,
  dropdown: /^(dropdown|menu|popover)$/,
};
const STRUCTURE = /^(group|groups|wrap|wrapper|container|list|row|rows|col|grid|icon|label|text|title|header|footer|body|content|inner|outer|area|bar|nav|item|items|close|overlay|backdrop|trigger|toggle|arrow|caret|link|image|img|actions|section|holder|box)$/;
const PAINT = /^(background|background-color|border|border-color|border-radius|padding|padding-inline|padding-block|box-shadow|color)$/;

// A class or element at the end of each selector in a rule, with the role its name suggests.
function roleHits(sel) {
  const out = [];
  for (const part of sel.split(',')) {
    const last = part.trim().split(/[\s>+~]+/).pop() ?? '';
    const classes = [...last.matchAll(/\.([\w-]+)/g)].map((m) => m[1]).filter((c) => !c.includes('__'));
    const el = /^(button|input|select|textarea|dialog)\b/.exec(last)?.[1];
    for (const c of classes) {
      const words = c.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase().split(/[-_]+/).filter(Boolean);
      const k = words.findIndex((w) => Object.values(ROLES).some((re) => re.test(w)));
      const role = k < 0 || words.slice(k + 1).some((w) => STRUCTURE.test(w)) ? null : Object.keys(ROLES).find((n) => ROLES[n].test(words[k]));
      const family = role && c.split('--')[0].replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase().split(/[-_]+/).slice(0, k + 1).join('-');
      out.push({ cls: c, role, family });
    }
    if (el && !classes.length) out.push({ cls: `<${el}>`, el: true, role: { input: 'field', select: 'field', textarea: 'field' }[el] ?? el, family: `<${el}>` });
  }
  return out;
}

// The role a part file is, from its name (field.css, value-field.css, sheets.css).
export function roleOfFile(file) {
  const words = file.split('/').pop().replace(/\.[^.]+$/, '').replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase().split(/[-_.]+/).filter(Boolean);
  for (const w of [...words].reverse()) {
    const role = Object.keys(ROLES).find((n) => ROLES[n].test(w) || ROLES[n].test(w.replace(/s$/, '')));
    if (role) return role;
  }
  return null;
}

// Parts by role. Inside the `parts` folder a file is one part, so one family,
// whatever its classes are called; its role comes from the file's name, and a
// file whose name is no role (profile.css) is a part of its own, not a redraw.
// A class a part file defines stays that part's wherever else it is styled.
// Elsewhere, class names say the role and family.
export function redraws(model) {
  const roles = {};
  const skip = (f) => model.tokenFiles.has(f.path) || isSpecimen(f.path, model.cfg);
  const painted = (r) => STYLE_ORIGINS.has(r.origin) && r.sel && r.decls.some((d) => PAINT.test(d.prop) && !d.ignored);
  const owner = new Map();
  for (const f of model.files) {
    if (skip(f) || !inParts(f.path, model.cfg)) continue;
    for (const r of f.rules) if (painted(r)) for (const h of roleHits(r.sel)) if (!h.el && !owner.has(h.cls)) owner.set(h.cls, f.path);
  }
  const add = (role, family, cls, f, r) => {
    roles[role] ??= new Map();
    if (!roles[role].has(family)) roles[role].set(family, { family, classes: new Set(), at: [], files: new Set() });
    const fam = roles[role].get(family);
    fam.classes.add(cls);
    fam.files.add(f.path);
    if (fam.at.length < 4) fam.at.push(`${f.path}:${r.line}`);
  };
  for (const f of model.files) {
    if (skip(f)) continue;
    const part = inParts(f.path, model.cfg) ? f.path : null;
    for (const r of f.rules) {
      if (!painted(r)) continue;
      for (const h of roleHits(r.sel)) {
        const file = part ?? (!h.el && owner.get(h.cls));
        if (file) { const role = roleOfFile(file); if (role && (h.role || file === part)) add(role, file, h.cls, f, r); }
        else if (h.role) add(h.role, h.family, h.cls, f, r);
      }
    }
  }
  return Object.entries(roles).map(([role, m]) => ({ role, families: [...m.values()].sort((a, b) => b.classes.size - a.classes.size) }))
    .filter((r) => r.families.length > 1 || r.families.some((f) => f.files.size > 2))
    .sort((a, b) => b.families.length - a.families.length);
}

export function markupDupes(model) {
  const occ = [];
  for (const f of model.files) if (!isSpecimen(f.path, model.cfg)) f.trees.forEach((t, i) => occ.push({ ...t, file: f.path, key: `${f.path}#${i}`, pkey: t.p >= 0 ? `${f.path}#${t.p}` : null }));
  const by = (k, min) => {
    const m = new Map();
    for (const o of occ) if (o.size >= min) { if (!m.has(o[k])) m.set(o[k], []); m.get(o[k]).push(o); }
    return [...m.values()].filter((g) => g.length > 1);
  };
  // Copies that are all siblings are a list (render it from data), not a component drawn twice.
  const exact = by('e', 4).filter((g) => g.some((o) => o.cls) && new Set(g.map((o) => o.pkey ?? o.file)).size > 1);
  const shape = by('s', 6).filter((g) => new Set(g.map((o) => o.e)).size > 1 && new Set(g.map((o) => o.file)).size > 1);
  const maximal = (groups) => {
    const where = new Map();
    groups.forEach((g, i) => g.forEach((o) => where.set(o.key, i)));
    return groups.filter((g) => {
      const ps = g.map((o) => o.pkey && where.get(o.pkey));
      return !(ps.every((p) => p != null && p === ps[0]) && groups[ps[0]].length === g.length);
    });
  };
  const fmt = (g) => ({ size: g[0].size, count: g.length, files: new Set(g.map((o) => o.file)).size, label: g[0].label, kids: g[0].kids, at: g.slice(0, 6).map((o) => `${o.file}:${o.line}`) });
  const score = (g) => g.size * g.count;
  return {
    exact: maximal(exact).map(fmt).sort((a, b) => score(b) - score(a)),
    shape: maximal(shape).map(fmt).sort((a, b) => score(b) - score(a)),
  };
}

const pl = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function audit(model) {
  const colors = colorsOf(model);
  const scales = Object.fromEntries(['space', 'radius', 'font-size'].map((c) => [c, scaleOf(model, c)]));
  const kinds = (k) => tally(model.occ.filter((o) => o.lit.kind === k), (o) => o.lit.norm ?? o.lit.n ?? o.lit.ms ?? o.lit.raw);
  const fonts = kinds('font');
  const blocks = duplicateBlocks(model, colors);
  const parts = redraws(model);
  const markup = markupDupes(model);

  const tokenRatio = model.slots ? model.tokenized / model.slots : 1;
  const colorScore = colors.items.length ? 1 - Math.min(1, colors.near.reduce((a, g) => a + g.members.length - 1, 0) / colors.items.length + Math.max(0, colors.groups.length - 24) / 48) : 1;
  // Off-grid uses against every spacing and radius declaration, tokens included.
  const spaceSlots = (model.slotsBy.space ?? 0) + (model.slotsBy.radius ?? 0);
  const offUses = [...scales.space.offGrid, ...scales.radius.offGrid].reduce((n, i) => n + i.count, 0);
  const gridScore = spaceSlots ? Math.max(0, 1 - (offUses / spaceSlots) * 2) : 1;
  const dupScore = blocks.rules ? 1 - Math.min(1, (blocks.duplicated + blocks.near.length) / blocks.rules * 2) : 1;
  const extraFamilies = parts.reduce((a, r) => a + r.families.length - 1, 0);
  const reuseScore = 1 - Math.min(1, extraFamilies / 24 + markup.exact.length / 80);
  // Hacks with a known better way, against every rule block scanned.
  const hacks = techniqueHits(model, { parts: model.foundation ? foundationClasses(model.foundation) : new Set() });
  const ruleBlocks = model.files.filter((f) => !model.tokenFiles.has(f.path)).reduce((n, f) => n + f.rules.filter((r) => ['css', 'style', 'css-in-js'].includes(r.origin) && r.decls.length).length, 0);
  const techScore = ruleBlocks ? Math.max(0, 1 - (hacks.length / ruleBlocks) * 3) : 1;
  const hackKinds = tally(hacks, (h) => h.rule);
  // Every interactive element and the states it has: default, hover,
  // focus-visible, active and (for one that can be disabled) disabled.
  const states = stateTable(model);
  const incomplete = states.filter((s) => s.missing.length);
  // The worst offenders behind each line, most uses first: what to fix first.
  const hardLits = tally(model.occ.filter((o) => o.counted), (o) => o.lit.hex ?? o.lit.raw);
  const offs = [...scales.space.offGrid, ...scales.radius.offGrid].sort((a, b) => b.count - a.count);
  const top = {
    tokens: hardLits.slice(0, 3).map((i) => ({ what: i.value, count: i.count, at: i.at[0] })),
    colors: colors.near.slice(0, 3).map((g) => ({ what: g.members.map((m) => m.value).join(' ≈ '), count: g.count, at: null })),
    scale: offs.slice(0, 3).map((i) => ({ what: `${+i.value.toFixed(2)}px`, count: i.count, at: i.at[0] })),
    duplication: [...blocks.groups.slice(0, 3).map((g) => ({ what: g.rules.map((r) => r.sel).slice(0, 2).join(' ≡ '), count: g.rules.length, at: `${g.rules[0].file}:${g.rules[0].line}` })),
      ...blocks.near.slice(0, 3).map((n) => ({ what: `${n.a.sel} ≈ ${n.b.sel}`, count: 2, at: `${n.a.file}:${n.a.line}` }))].slice(0, 3),
    reuse: [...parts.slice(0, 3).map((r) => ({ what: `${r.role}: ${r.families.map((f) => f.family).slice(0, 3).join(', ')}`, count: r.families.length, at: r.families[0].at[0] })),
      ...markup.exact.slice(0, 3).map((m) => ({ what: m.label, count: m.count, at: m.at[0] }))].slice(0, 3),
    technique: hackKinds.slice(0, 3).map((k) => ({ what: k.value, count: k.count, at: k.at[0] })),
  };
  const breakdown = {
    tokens: { score: Math.round(tokenRatio * 30), of: 30, note: `${model.slots - model.tokenized} of ${model.slots} design values hard-coded` },
    colors: { score: Math.round(colorScore * 15), of: 15, note: `${colors.items.length} distinct hard-coded colours, ${pl(colors.near.length, 'near-identical group')}` },
    scale: { score: Math.round(gridScore * 15), of: 15, note: `${offUses} of ${spaceSlots} spacing/radius values off the ${model.cfg.grid}px grid` },
    duplication: { score: Math.round(dupScore * 15), of: 15, note: `${blocks.duplicated} of ${blocks.rules} rules duplicated, ${pl(blocks.near.length, 'near-duplicate pair')}` },
    reuse: { score: Math.round(reuseScore * 15), of: 15, note: `${pl(markup.exact.length, 'repeated markup block')}, ${pl(extraFamilies, 'extra part family', 'extra part families')}` },
    technique: { score: Math.round(techScore * 10), of: 10, note: `${pl(hacks.length, 'hack')} with a better way, in ${pl(ruleBlocks, 'rule block')}; ${states.length - incomplete.length} of ${pl(states.length, 'interactive element')} with every state` },
  };
  for (const [k, v] of Object.entries(breakdown)) v.top = v.score < v.of ? top[k] : [];
  const score = Object.values(breakdown).reduce((a, b) => a + b.score, 0);
  return {
    score, breakdown, colors, scales, fonts,
    weights: kinds('weight'), shadows: kinds('shadow'), durations: kinds('time'), z: kinds('z'),
    blocks, parts, markup, hacks, states,
    // What the score can't see: rules a person or an agent has to look at.
    unchecked: uncheckedRules(model),
    hardcoded: model.slots - model.tokenized,
    counted: { total: model.slots, by: { ...model.slotsBy }, neutral: model.neutral ?? 0 },
    tokenFiles: [...model.tokenFiles],
  };
}
