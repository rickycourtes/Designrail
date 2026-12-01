// The kit: list parts, and `eject` one into a project. A project normally
// imports the parts from the foundation (@rickycourtes/designrail/foundation.css) so every
// update reaches it; ejecting copies a part in for the project to own, and
// from then on that part no longer follows the foundation. Any token the part
// reads that the project lacks (no foundation installed) is added to its token
// file, derived from the contract so it follows the project's colours.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCss } from './css.js';
import { CONTRACT } from './contract.js';
import { saveConfig } from './project.js';

export const KIT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'kit');

export const PARTS = {
  base: ['base.css'],
  button: ['button.css'],
  field: ['field.css'],
  card: ['card.css'],
  pill: ['pill.css'],
  dropdown: ['dropdown.css', 'dropdown.js'],
  toast: ['toast.css', 'toast.js'],
  sheet: ['sheet.css'],
  tooltip: ['tooltip.css', 'tooltip.js'],
  nav: ['nav.css'],
  icon: ['icon.css'],
  code: ['code.css', 'code.js'],
  foot: ['foot.css'],
  text: ['text.css'],
  grid: ['grid.css', 'grid.js'],
};

export function partAbout(name) {
  const css = fs.readFileSync(path.join(KIT, 'parts', PARTS[name][0]), 'utf8');
  return /\/\*\s*[\w-]+:\s*([^.\n]*)/.exec(css)?.[1]?.trim() ?? '';
}

function kitTokens() {
  const { rules } = parseCss(fs.readFileSync(path.join(KIT, 'tokens.css'), 'utf8'));
  const m = new Map();
  for (const r of rules) if (r.sel === ':root') for (const d of r.decls) m.set(d.prop, d.value);
  const resolve = (v, depth = 0) => (depth > 8 ? v : v.replace(/var\((--[\w-]+)\)/g, (all, n) => (m.has(n) ? resolve(m.get(n), depth + 1) : all)));
  return { raw: m, resolve };
}

// The value a missing token gets: the contract's derivation (built on other
// contract names, so it follows the project), else the kit's literal.
function defaultFor(name, kit) {
  const c = CONTRACT.find((x) => x.name === name);
  if (c?.derive) return c.derive;
  const sp = /^--space-(\d+)$/.exec(name);
  if (sp) return `${sp[1]}px`;
  if (kit.raw.has(name)) return kit.resolve(kit.raw.get(name));
  return null;
}

export function ejectParts(model, names, { force = false, dry = false } = {}) {
  const { root, cfg } = model;
  const from = model.foundation?.dir ?? KIT;
  const kit = kitTokens();
  const copied = [], skipped = [];
  const reads = new Set(), local = new Set();
  for (const name of names) {
    if (!PARTS[name]) throw new Error(`no part "${name}"; parts: ${Object.keys(PARTS).join(', ')}`);
    for (const file of PARTS[name]) {
      const src = path.join(from, 'parts', file);
      const dest = path.join(root, cfg.parts, file);
      const text = fs.readFileSync(src, 'utf8');
      if (file.endsWith('.css')) {
        for (const m of text.matchAll(/var\((--[\w-]+)/g)) reads.add(m[1]);
        for (const m of text.matchAll(/(--[\w-]+)\s*:/g)) local.add(m[1]);
      }
      if (fs.existsSync(dest) && !force) { skipped.push(path.join(cfg.parts, file)); continue; }
      if (!dry) { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, text); }
      copied.push(path.join(cfg.parts, file));
    }
  }
  // Close over derivations: --fill reads --text, so a project without --text needs both.
  const missing = new Map();
  const want = [...reads].filter((n) => !local.has(n));
  while (want.length) {
    const n = want.shift();
    if (model.defs.has(n) || missing.has(n)) continue;
    const v = defaultFor(n, kit);
    if (v == null) continue;
    missing.set(n, v);
    for (const m of v.matchAll(/var\((--[\w-]+)/g)) want.push(m[1]);
  }
  let tokenFile = null;
  if (missing.size) {
    const existing = [...model.tokenFiles];
    const semantic = existing.find((f) => model.files.find((x) => x.path === f)?.rules.some((r) => r.decls.some((d) => /var\(/.test(d.value))));
    tokenFile = semantic ?? existing[0] ?? cfg.tokens[cfg.tokens.length - 1];
    const order = CONTRACT.map((c) => c.name);
    const lines = [...missing].sort((a, b) => (order.indexOf(a[0]) + 1 || 999) - (order.indexOf(b[0]) + 1 || 999) || (a[0] < b[0] ? -1 : 1)).map(([n, v]) => `  ${n}: ${v};`);
    const block = `\n/* --- added by designrail eject ${names.join(' ')}: tokens these parts read that the project had none of. Point them at your own values. --- */\n:root {\n${lines.join('\n')}\n}\n`;
    if (!dry) {
      const p = path.join(root, tokenFile);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.appendFileSync(p, block);
    }
  }
  if (!dry && copied.length) saveConfig(root, { ejected: [...new Set([...(cfg.ejected ?? []), ...names])] });
  return { copied, skipped, missing: [...missing], tokenFile };
}
