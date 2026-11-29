// Check: the drift gate. Every rule's hits on the project; with --staged or
// --base REF, only the hits the change adds (git is the baseline, there is no
// baseline file), so a messy codebase can adopt it today and only get cleaner.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildModel, slotOf, pickDef } from './model.js';
import { analyze, ALL_EXT } from './sources.js';
import { duplicateBlocks } from './audit.js';
import { tokenIndex, primitivesOf } from './tokens.js';
import { matcher } from './fix.js';
import { CONTRACT } from './contract.js';
import { PARTS } from './kit.js';
import { splitTop } from './css.js';
import { normValue } from './values.js';

// The tokens that make a project look like itself; the rest derive from them.
const CORE = ['--surface', '--text', '--accent', '--text-on-accent', '--font-ui'];
// Where a part is used may place it, never restyle it. Interaction
// properties (cursor, touch-action, overflow, scroll-*) aren't look either.
// The subject compound of one selector: :has()/:not() arguments dropped, then the part after the last combinator.
function subjectOf(sel) {
  let out = '', i = 0;
  const s = sel.trim();
  while (i < s.length) {
    const m = /^:(has|not)\(/.exec(s.slice(i));
    if (!m) { out += s[i++]; continue; }
    let depth = 0, j = i + m[0].length - 1;
    for (; j < s.length; j++) { if (s[j] === '(') depth++; else if (s[j] === ')' && --depth === 0) break; }
    i = j + 1;
  }
  return out.split(/[\s>+~]+/).filter(Boolean).pop() ?? '';
}
const LAYOUT = /^(margin(-[\w-]+)?|grid(-[\w-]+)?|flex(-[\w-]+)?|order|align-self|justify-self|place-self|(min-|max-)?(width|height|inline-size|block-size)|position|inset(-[\w-]+)?|top|right|bottom|left|z-index|display|visibility|opacity|pointer-events|transition(-[\w-]+)?|transform|animation(-[\w-]+)?|view-transition-name|contain|cursor|(-webkit-)?user-select|touch-action|-webkit-tap-highlight-color|-webkit-touch-callout|will-change|overflow(-x|-y)?|overscroll-behavior(-[\w-]+)?|scroll-[\w-]+)$/;
const HELPERS = new Set(['stack', 'row', 'tight', 'loose', 'muted', 'small', 'dot', 'inset', 'end', 'actions']);

// Classes the foundation's parts own: the first class each selector names
// (.btn in `.btn.primary`, .field in `.field > .label`).
export function foundationClasses(foundation) {
  const out = new Set();
  for (const f of foundation.files) {
    if (!/parts\/(?!base)/.test(f.path)) continue;
    for (const r of f.rules) for (const part of splitTop(r.sel ?? '')) {
      const c = /\.([\w-]+)/.exec(part.split(/[\s>+~]+/)[0] ?? '')?.[1];
      if (c && !HELPERS.has(c)) out.add(c);
    }
  }
  return out;
}

// The foundation's declarations by selector (one compound or complex selector,
// spacing folded; `:where(a, b)` alone counts as a and b) and context (its
// @media/@supports, @layer dropped: the foundation is layered, the project
// usually isn't).
const ctxOf = (media) => (media ?? '').split(' and @').map((m) => m.replace(/^@?/, '@')).filter((m) => m !== '@' && !/^@layer\b/.test(m)).join(' and ');
const normSel = (s) => s.trim().replace(/\s+/g, ' ').replace(/\s*([>+~])\s*/g, '$1');
export function foundationDecls(foundation) {
  const out = new Map();
  for (const f of foundation.files) {
    if (/tokens\.css$/.test(f.path)) continue;
    for (const r of f.rules) {
      if (!r.sel) continue;
      for (const part of splitTop(r.sel)) {
        const w = /^:where\((.*)\)$/.exec(part.trim());
        for (const sel of w ? splitTop(w[1]) : [part]) {
          const key = `${ctxOf(r.media)}|${normSel(sel)}`;
          if (!out.has(key)) out.set(key, new Map());
          for (const d of r.decls) out.get(key).set(d.prop, { value: d.value, file: f.path, line: d.line });
        }
      }
    }
  }
  return out;
}

// The `{id · checks}` tags of a rules file, with the line each sits on.
const BASE_RULES = new URL('../rules/DESIGN.md', import.meta.url);
export function ruleIds(text) {
  const out = [];
  text.split('\n').forEach((l, i) => { for (const m of l.matchAll(/\{([a-z][\w-]*\.[\w.-]+)\s*(?:·[^}]*)?\}/g)) out.push({ id: m[1], line: i + 1 }); });
  return out;
}
let baseIds;
const baseRuleIds = () => (baseIds ??= new Set(ruleIds(fs.readFileSync(BASE_RULES, 'utf8')).map((r) => r.id)));
// The project's DESIGN.md: what `baselines` read from git, else the file.
function projectRules(model) {
  if (model.designRules !== undefined) return model.designRules;
  try { return fs.readFileSync(path.join(model.root, 'DESIGN.md'), 'utf8'); } catch { return null; }
}

const SLOTS = new Set(['color', 'space', 'radius', 'font-size', 'font', 'shadow']);

export function hits(model) {
  const rules = model.cfg.rules;
  const out = [];
  const on = (r) => rules[r] && rules[r] !== 'off';
  const hit = (rule, file, line, msg, key) => out.push({ rule, level: rules[rule], file, line, msg, key: `${rule}|${file}|${key}` });

  if (on('hardcoded')) {
    const { pick } = matcher(model);
    for (const o of model.occ) {
      const slot = slotOf(o.lit);
      if (!SLOTS.has(slot) || (o.prop.startsWith('--') && slot !== 'color')) continue;
      const m = pick(o);
      hit('hardcoded', o.file, o.line, `${o.prop}: ${o.lit.raw}${m ? ` → var(${m.token.name})` : ' (no token holds it)'}`, `${o.sel}|${o.prop}|${o.lit.raw}`);
    }
  }
  if (on('unresolved')) {
    for (const [name, list] of model.uses) {
      if (model.defs.has(name) || model.runtime.has(name) || model.cfg.runtimeTokens.some((p) => name.startsWith(p))) continue;
      for (const u of list) if (!u.js && !u.external && !u.fallback) hit('unresolved', u.file, u.line, `var(${name}) is defined nowhere`, name);
    }
  }
  const tokens = tokenIndex(model);
  if (on('primitive-direct') && model.cfg.semanticOnly) {
    const prims = primitivesOf(tokens);
    for (const [name, list] of model.uses) {
      if (!prims.has(name) || model.cfg.allowPrimitives.some((p) => name.startsWith(p))) continue;
      for (const u of list) if (!u.inTokens && !u.js && !u.external) hit('primitive-direct', u.file, u.line, `${name} is a primitive; read the semantic token built on it`, name);
    }
  }
  if (on('unused')) {
    const api = new Set(CONTRACT.map((c) => c.name));
    for (const t of tokens) if (!t.external && !api.has(t.name) && !model.uses.has(t.name) && !model.runtime.has(t.name)) hit('unused', t.file, t.line, `${t.name} is never read`, t.name);
  }
  if (on('duplicate-block')) {
    for (const g of duplicateBlocks(model).groups) {
      const [first, ...rest] = g.rules;
      for (const r of rest) hit('duplicate-block', r.file, r.line, `${r.sel} repeats ${first.sel} (${first.file}:${first.line}), ${g.decls.length} declarations`, `${r.sel}|${g.decls.join(';')}`);
    }
  }
  if (on('contract') && model.foundation) {
    // The values that make a project look like itself. Left unset, it shows the foundation's.
    for (const name of CORE) {
      const own = (model.defs.get(name) ?? []).some((d) => !d.external);
      if (!own) hit('contract', model.cfg.tokens[model.cfg.tokens.length - 1], 1, `${name} is the foundation's default; set it in your theme`, name);
    }
  }
  if (on('part-restyle') && model.foundation) {
    const parts = foundationClasses(model.foundation);
    const own = new Set((model.cfg.ejected ?? []).flatMap((p) => PARTS[p] ?? []).map((f) => `${model.cfg.parts}/${f}`));
    for (const f of model.files) {
      if (model.tokenFiles.has(f.path) || own.has(f.path)) continue;
      for (const r of f.rules) {
        if (!['css', 'style', 'css-in-js'].includes(r.origin) || !r.sel) continue;
        const looks = r.decls.filter((d) => !d.prop.startsWith('--') && !LAYOUT.test(d.prop));
        if (!looks.length) continue;
        for (const part of splitTop(r.sel)) {
          // Only the subject compound counts: a class inside :has() or :not() is a condition, not what gets styled.
          const last = subjectOf(part);
          const classes = [...last.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
          const hitPart = classes.find((c) => parts.has(c));
          if (!hitPart) continue;
          hit('part-restyle', f.path, r.line, `${part.trim()} restyles .${hitPart} (${looks.map((d) => d.prop).slice(0, 3).join(', ')}); set its knobs (--${hitPart.split('-')[0]}-…) on a variant instead, so foundation updates still reach it`, `${part.trim()}|${looks.map((d) => d.prop).join(',')}`);
          break;
        }
      }
    }
  }
  if (on('redundant') && model.foundation) {
    // A declaration that sets what the foundation already gives the same
    // selector, value for value once var()s are resolved: delete it.
    const base = foundationDecls(model.foundation);
    const own = new Set((model.cfg.ejected ?? []).flatMap((p) => PARTS[p] ?? []).map((f) => `${model.cfg.parts}/${f}`));
    // A var() resolves as the element sees it: a knob the same rule sets
    // first (a part's local --card-rim), then the project's own :root (a
    // theme kept outside token files still themes), then the model's pick.
    const rootDef = (n) => (model.defs.get(n) ?? []).find((x) => !x.external && !x.media && /^(:root|html)$/.test(x.sel ?? ''));
    const lookup = (n, local, seen) => {
      if (seen.has(n)) return null;
      seen.add(n);
      const v = local?.get(n)?.value ?? rootDef(n)?.value ?? pickDef(model.defs.get(n))?.value;
      return v == null ? null : flat(v, local, seen);
    };
    const px = (v) => v.replace(/(\d*\.?\d+)rem\b/g, (_, n) => `${+(n * 16).toFixed(3)}px`);
    const flat = (v, local = null, seen = new Set()) => px(normValue(v.replace(/var\(\s*(--[\w-]+)\s*(?:,[^)]*)?\)/g, (all, n) => lookup(n, local, new Set(seen)) ?? all)));
    const same = (a, b, local) => normValue(a) === normValue(b) || flat(a) === flat(b, local);
    for (const f of model.files) {
      if (model.tokenFiles.has(f.path) || own.has(f.path)) continue;
      for (const r of f.rules) {
        if (!['css', 'style'].includes(r.origin) || !r.sel || !r.decls.length) continue;
        const parts = splitTop(r.sel);
        const ctx = ctxOf(r.media);
        // A selector list counts only where every selector in it gets the same value.
        const repeats = r.decls.map((d) => {
          if (d.ignored) return null;
          let where = null;
          for (const part of parts) {
            const local = base.get(`${ctx}|${normSel(part)}`);
            const b = local?.get(d.prop);
            if (!b || !same(d.value, b.value, local)) return null;
            where ??= b;
          }
          return where && { d, where };
        });
        const found = repeats.filter(Boolean);
        if (!found.length) continue;
        const at = `${found[0].where.file.replace(/^designrail:/, '')}:${found[0].where.line}`;
        if (found.length === r.decls.length) {
          hit('redundant', f.path, r.line, `${r.sel} repeats the foundation (${at}) in every declaration; delete the rule`, `${r.sel}|*`);
        } else for (const { d, where } of found) {
          hit('redundant', f.path, d.line, `${r.sel} { ${d.prop} } repeats the foundation (${where.file.replace(/^designrail:/, '')}:${where.line}); delete the declaration`, `${r.sel}|${d.prop}`);
        }
      }
    }
  }
  if (on('rules-override') && model.root) {
    // A project's rules extend the base; reusing a base id overrides it.
    const text = projectRules(model);
    const base = baseRuleIds();
    if (text) for (const r of ruleIds(text)) if (base.has(r.id)) hit('rules-override', 'DESIGN.md', r.line, `{${r.id}} is a designrail base rule; a project rule adds to the base under an id of its own, never restates or overrides one`, r.id);
  }
  if (on('tracked-caps')) {
    for (const f of model.files) for (const r of f.rules) {
      const up = r.decls.some((d) => d.prop === 'text-transform' && /uppercase/.test(d.value));
      const ls = r.decls.find((d) => d.prop === 'letter-spacing' && (parseFloat(d.value) > 0.04 || /[1-9][\d.]*px/.test(d.value)));
      if (up && ls) hit('tracked-caps', f.path, r.line, `${r.sel}: tracked-out capitals; use sentence case`, r.sel);
    }
  }
  return out;
}

function git(root, args) {
  const r = spawnSync('git', args, { cwd: root, maxBuffer: 1 << 28, encoding: 'utf8' });
  if (r.status) throw new Error(`git ${args.join(' ')}: ${r.stderr.trim()}`);
  return r.stdout;
}

// The project as it was at `base` ('HEAD' or a ref), and as it is now (the
// index with `staged`, else the working tree). Unchanged files are shared.
export function baselines(project, { base = 'HEAD', staged = false }) {
  const { root } = project;
  const changed = new Set(git(root, staged ? ['diff', '--cached', '--name-only', base] : ['diff', '--name-only', base]).split('\n').filter((f) => ALL_EXT.test(f)));
  if (!staged) for (const f of git(root, ['ls-files', '--others', '--exclude-standard']).split('\n')) if (ALL_EXT.test(f)) changed.add(f);
  const show = (spec) => { const r = spawnSync('git', ['show', spec], { cwd: root, maxBuffer: 1 << 28, encoding: 'utf8' }); return r.status ? null : r.stdout; };
  // DESIGN.md as it was and as it is, so rules-override counts only new overrides.
  const rulesThen = show(`${base}:DESIGN.md`);
  const rulesNow = staged ? show(':DESIGN.md') : undefined;
  const keep = project.files.filter((f) => !changed.has(f.path));
  const then = [...keep], now = staged ? [...keep] : [...project.files];
  for (const rel of changed) {
    const was = show(`${base}:${rel}`);
    if (was != null) then.push({ path: rel, ...analyze(rel, was) });
    if (staged) { const is = show(`:${rel}`); if (is != null) now.push({ path: rel, ...analyze(rel, is) }); }
  }
  return { then: buildModel({ ...project, files: then, designRules: rulesThen }), now: buildModel({ ...project, files: now, ...(staged ? { designRules: rulesNow } : {}) }), changed: [...changed] };
}

// Hits in `now` beyond what `then` had: a count per key, so one more use of a
// hardcoded value is new even where the same value already drifted.
export function added(thenHits, nowHits) {
  const seen = new Map();
  for (const h of thenHits) seen.set(h.key, (seen.get(h.key) ?? 0) + 1);
  return nowHits.filter((h) => { const n = seen.get(h.key) ?? 0; if (n > 0) { seen.set(h.key, n - 1); return false; } return true; });
}
