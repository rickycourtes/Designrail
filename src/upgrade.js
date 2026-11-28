// Upgrade: move a project from the foundation version it was on
// (`foundation` in designrail.config.json) to the one installed. Every
// version's entry in kit/changes.json says what it renamed, added and
// removed; renames are rewritten across the project, the rest is reported,
// and ejected parts that drifted from the foundation are named.
import fs from 'node:fs';
import path from 'node:path';
import { PARTS } from './kit.js';

export const semver = (v) => String(v ?? '0.0.0').split('.').map((n) => parseInt(n, 10) || 0);
export const cmp = (a, b) => { const x = semver(a), y = semver(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function planUpgrade(model) {
  const f = model.foundation;
  if (!f) return null;
  const from = model.cfg.foundation ?? '0.0.0';
  const to = f.version;
  let log = [];
  try { log = JSON.parse(fs.readFileSync(path.join(f.dir, 'changes.json'), 'utf8')); } catch { /* an old foundation without a log */ }
  const steps = log.filter((c) => cmp(c.version, from) > 0 && cmp(c.version, to) <= 0).sort((a, b) => cmp(a.version, b.version));

  // Renames chain across versions: --a → --b in one, --b → --c in the next, is --a → --c.
  const renames = new Map();
  for (const s of steps) for (const [a, b] of Object.entries(s.renamed ?? {})) {
    for (const [k, v] of renames) if (v === a) renames.set(k, b);
    renames.set(a, b);
  }
  const edits = new Map();
  for (const file of model.files) {
    if (!renames.size) break;
    const p = path.join(model.root, file.path);
    const before = fs.readFileSync(p, 'utf8');
    let text = before, count = 0;
    for (const [a, b] of renames) {
      if (a.startsWith('--')) {
        text = text.replace(new RegExp(`(?<![\\w-])${esc(a)}(?![\\w-])`, 'g'), () => { count++; return b; });
      } else if (a.startsWith('.')) {
        const from = a.slice(1), to = b.replace(/^\./, '');
        // In selectors, and inside class / className attribute values.
        text = text.replace(new RegExp(`\\.${esc(from)}(?![\\w-])`, 'g'), () => { count++; return '.' + to; });
        text = text.replace(/\b(class|className)=(["'])([^"']*)\2/g, (all, attr, q, v) => `${attr}=${q}${v.replace(new RegExp(`(^|\\s)${esc(from)}(?=\\s|$)`, 'g'), (m, sp) => { count++; return sp + to; })}${q}`);
      }
    }
    if (count) edits.set(file.path, { text, count });
  }

  const added = { tokens: new Set(), parts: new Set(), classes: new Set() };
  const removed = { tokens: new Set(), parts: new Set() };
  for (const s of steps) {
    for (const k of Object.keys(added)) for (const x of s.added?.[k] ?? []) added[k].add(x);
    for (const k of Object.keys(removed)) for (const x of s.removed?.[k] ?? []) removed[k].add(x);
  }
  // Removed tokens the project still reads.
  const stillRead = [...removed.tokens].filter((t) => (model.uses.get(t) ?? []).some((u) => !u.external));

  // Ejected parts: the project's copy no longer follows the foundation.
  const drifted = [];
  for (const part of model.cfg.ejected ?? []) for (const file of PARTS[part] ?? []) {
    const mine = path.join(model.root, model.cfg.parts, file);
    const theirs = path.join(f.dir, 'parts', file);
    if (fs.existsSync(mine) && fs.existsSync(theirs) && fs.readFileSync(mine, 'utf8') !== fs.readFileSync(theirs, 'utf8')) drifted.push(`${model.cfg.parts}/${file}`);
  }
  return { from, to, steps, renames: [...renames], edits, added, removed, stillRead, drifted, current: cmp(from, to) >= 0 };
}

export function applyUpgrade(root, plan) {
  for (const [file, { text }] of plan.edits) fs.writeFileSync(path.join(root, file), text);
}
