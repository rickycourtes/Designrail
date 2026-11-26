// Trace: a selector's values down the token chain (rule → semantic →
// primitive → literal, file:line at each step), or a token's reach: what it
// is built on, what is built on it, and everywhere it is read.
import { pickDef } from './model.js';

function chainOf(model, name) {
  const steps = [];
  const seen = new Set();
  let cur = name;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const d = pickDef(model.defs.get(cur));
    if (!d) { steps.push({ name: cur, missing: !model.runtime.has(cur), runtime: model.runtime.has(cur) }); break; }
    steps.push({ name: cur, value: d.value, at: `${d.file}:${d.line}` });
    cur = /^var\(\s*(--[\w-]+)\s*(,[^)]*)?\)$/.exec(d.value.trim())?.[1];
  }
  return steps;
}

export function traceSelector(model, query) {
  const q = query.trim();
  const out = [];
  for (const f of model.files) for (const r of f.rules) {
    if (!r.sel || !r.sel.split(',').some((p) => p.trim() === q || p.trim().endsWith(q) || p.trim().split(/[\s>+~]+/).pop().startsWith(q + ':'))) continue;
    out.push({
      at: `${f.path}:${r.line}`, sel: r.sel, media: r.media,
      decls: r.decls.map((d) => ({ prop: d.prop, value: d.value, chains: [...d.value.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => chainOf(model, m[1])) })),
    });
  }
  return out;
}

export function traceToken(model, name) {
  const chain = chainOf(model, name);
  const builtOn = [];
  for (const [n, ds] of model.defs) if (ds.some((d) => new RegExp(`var\\(\\s*${name}\\b`).test(d.value))) builtOn.push(n);
  const reach = new Set([name]);
  let grew = true;
  while (grew) { grew = false; for (const [n, ds] of model.defs) if (!reach.has(n) && ds.some((d) => [...reach].some((r) => new RegExp(`var\\(\\s*${r}\\b`).test(d.value)))) { reach.add(n); grew = true; } }
  const uses = [...reach].flatMap((n) => (model.uses.get(n) ?? []).filter((u) => !u.inTokens).map((u) => ({ ...u, via: n })));
  return { chain, builtOn, reach: [...reach], uses };
}
