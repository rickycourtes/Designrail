// Scope: which of a project's tokens belong to the project and which belong
// to the foundation. The question has one answer per token, decided by the
// same few questions every time, so a new token is never a judgment call:
//
//   1. Does the foundation already define the name?
//        same value            → redundant  (delete yours; the foundation's reaches you)
//        a contract role       → theme      (the project's look for a foundation role)
//        another value, a step → shadows    (reshapes a step every part reads)
//        another value         → theme
//   2. Is the name in a scale's namespace (--space-N, --radius-N,
//      --font-size-N) and the value exactly N px?
//        yes → gap        (a step the foundation lacks: add it there)
//        no  → misnamed   (the name promises N px and gives something else)
//   3. Anything else is custom: the project's own palette, role or knob.
//
// Scale names belong to the foundation, so a project never mints one. A step
// it needs is either a `gap` (upstream it) or a role token of its own
// (`--nav-gap: 20px`), which `custom` allows.
import fs from 'node:fs';
import path from 'node:path';
import { CONTRACT } from './contract.js';
import { normValue, parseColor } from './values.js';

export const SCALES = [
  { cat: 'space', re: /^--space-(\d+)$/, unit: 'px' },
  { cat: 'radius', re: /^--radius-(\d+)$/, unit: 'px' },
  { cat: 'font-size', re: /^--font-size-(\d+)$/, unit: 'px' },
];

const px = (v) => v.replace(/(\d*\.?\d+)rem\b/g, (_, n) => `${+(n * 16).toFixed(3)}px`);
const flat = (v) => normValue(px(v));

export function scaleOf(name) {
  for (const s of SCALES) {
    const m = s.re.exec(name);
    if (m) return { ...s, step: Number(m[1]) };
  }
  return null;
}

// What a custom token is, for reading the list: a colour, an alias of another
// token, or a value (a size, a knob).
function kindOf(own) {
  const v = own.value.trim();
  if (/^var\(/.test(v)) return 'alias';
  if (parseColor(v)) return 'palette';
  return 'value';
}

// → [{ name, verdict, kind?, value, file, line, uses, note }] for every token
// a project token file defines, in file order.
export function scopeOf(model) {
  const out = [];
  const contract = new Set(CONTRACT.map((c) => c.name));
  for (const [name, defs] of model.defs) {
    const own = defs.find((d) => !d.external && d.inTokens);
    if (!own) continue;
    const base = defs.find((d) => d.external && d.inTokens);
    const uses = (model.uses.get(name) ?? []).filter((u) => !u.external).length;
    const scale = scaleOf(name);
    const t = { name, value: own.value.trim(), file: own.file, line: own.line, uses };
    if (base) {
      const theirs = base.value.trim();
      if (contract.has(name)) { t.verdict = 'theme'; t.note = 'the project\'s value for a foundation role'; }
      else if (flat(own.value) === flat(theirs)) { t.verdict = 'redundant'; t.note = `the foundation already defines ${name}: ${theirs}`; }
      else if (scale) { t.verdict = 'shadows'; t.note = `the foundation's ${name} is ${theirs}; every part that reads it changes with yours`; }
      else { t.verdict = 'theme'; t.note = `re-points the foundation's ${name} (${theirs})`; }
    } else if (scale) {
      const want = `${scale.step}${scale.unit}`;
      if (flat(own.value) === want) { t.verdict = 'gap'; t.note = `a ${scale.cat} step the foundation lacks`; }
      else { t.verdict = 'misnamed'; t.note = `${name} promises ${want}; the value is ${t.value}`; }
    } else {
      t.verdict = 'custom';
      t.kind = kindOf(own);
    }
    out.push(t);
  }
  return out;
}

export const VERDICTS = ['redundant', 'shadows', 'misnamed', 'gap', 'theme', 'custom'];

// What each verdict asks of the project.
export const ADVICE = {
  redundant: 'delete it: the foundation holds the same value, and its next one reaches you',
  shadows: 'rename it as a role (`--card-gap`), or drop it and use the foundation\'s step',
  misnamed: 'rename it as a role, or fix the value',
  gap: 'add the step to the foundation (kit/tokens.css), or name it as a role (`--nav-gap: 20px`)',
  theme: 'yours to set: a foundation role in the project\'s look',
  custom: 'yours: the project\'s own palette, role or knob',
};

// Project token files with `redundant` declarations removed. Only a
// declaration alone on its line (with an optional trailing comment) is
// touched; anything laid out another way is returned in `skipped`.
export function planScopeFix(model, items = scopeOf(model)) {
  const edits = new Map(); // file → { lines, drop: [line…] }
  const skipped = [];
  for (const t of items.filter((x) => x.verdict === 'redundant')) {
    if (!edits.has(t.file)) edits.set(t.file, { lines: fs.readFileSync(path.join(model.root, t.file), 'utf8').split('\n'), drop: [] });
    const e = edits.get(t.file);
    const alone = new RegExp(`^\\s*${t.name}\\s*:[^;{}]*;\\s*(/\\*.*\\*/)?\\s*$`).test(e.lines[t.line - 1] ?? '');
    if (alone) e.drop.push(t.line); else skipped.push(t);
  }
  return { edits, skipped };
}

export function applyScopeFix(model, plan) {
  let n = 0;
  for (const [file, { lines, drop }] of plan.edits) {
    if (!drop.length) continue;
    const gone = new Set(drop);
    fs.writeFileSync(path.join(model.root, file), lines.filter((_, i) => !gone.has(i + 1)).join('\n'));
    n += drop.length;
  }
  return n;
}
