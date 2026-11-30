// The design rules files: the base rules this package ships and a project's
// own DESIGN.md, read for their `{id · checks}` tags.
import fs from 'node:fs';
import path from 'node:path';

export const BASE_RULES = new URL('../rules/DESIGN.md', import.meta.url);

// → [{ id, checks, line }]: `checks` is what follows the `·` (`eye`, `check: hardcoded`…).
export function ruleTags(text) {
  const out = [];
  text.split('\n').forEach((l, i) => { for (const m of l.matchAll(/\{([a-z][\w-]*\.[\w.-]+)\s*(?:·\s*([^}]*))?\}/g)) out.push({ id: m[1], checks: (m[2] ?? '').trim(), line: i + 1 }); });
  return out;
}
export const ruleIds = (text) => ruleTags(text).map(({ id, line }) => ({ id, line }));

let base;
export const baseRules = () => (base ??= fs.readFileSync(BASE_RULES, 'utf8'));
export const baseRuleIds = () => new Set(ruleTags(baseRules()).map((r) => r.id));

// The project's DESIGN.md: what `baselines` read from git, else the file.
export function projectRules(model) {
  if (model.designRules !== undefined) return model.designRules;
  if (!model.root) return null;
  try { return fs.readFileSync(path.join(model.root, 'DESIGN.md'), 'utf8'); } catch { return null; }
}

// The rules no tool checks (tagged `eye` alone): a person or an agent has to look.
export function uncheckedRules(model) {
  const text = projectRules(model);
  return [...ruleTags(baseRules()), ...(text ? ruleTags(text) : [])].filter((r) => r.checks === 'eye').map((r) => r.id);
}
