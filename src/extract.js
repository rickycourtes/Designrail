// Extract: turn the values a project already uses into a token system.
// Primitives are named for what they are (--gray-100, --space-8); semantic
// tokens say what they are for (--surface, --text-muted) and are inferred
// from where each value is used. What the project never says is derived from
// the contract, and marked so.
import { cluster, colorsOf, scaleOf, ROLES } from './audit.js';
import { CONTRACT, KIT_SPACE, roleOfProp } from './contract.js';

const HUES = [['red', 25], ['orange', 50], ['amber', 72], ['yellow', 98], ['lime', 125], ['green', 145], ['emerald', 162], ['teal', 182], ['cyan', 210], ['sky', 232], ['blue', 258], ['indigo', 275], ['violet', 292], ['purple', 305], ['fuchsia', 325], ['pink', 350], ['rose', 8]];
const STEP_L = [[50, 0.985], [100, 0.967], [200, 0.928], [300, 0.872], [400, 0.75], [500, 0.62], [600, 0.53], [700, 0.45], [800, 0.37], [900, 0.29], [950, 0.2]];

const hueName = (H) => HUES.reduce((best, [n, h]) => { const d = Math.min(Math.abs(H - h), 360 - Math.abs(H - h)); return d < best.d ? { n, d } : best; }, { n: 'red', d: 999 }).n;

// Lightness → step, as a continuous curve, so two close colours get 450 and 500 rather than clash.
function stepL(step) {
  for (let i = 0; i < STEP_L.length - 1; i++) {
    const [s0, l0] = STEP_L[i], [s1, l1] = STEP_L[i + 1];
    if (step >= s0 && step <= s1) return l0 + ((l1 - l0) * (step - s0)) / (s1 - s0);
  }
  return step < 50 ? 1 : 0.15;
}
const CANDIDATE_STEPS = Array.from({ length: 39 }, (_, i) => 25 + i * 25);

// Grey: little chroma for its lightness. Near white or black a small chroma
// is already a visible tint (#fef2f2 is pink, not grey).
export const isNeutral = (f) => f.C < 0.035 && f.C / Math.max(0.02, Math.min(f.L, 1 - f.L)) < 0.25;

function colorName(f, taken) {
  const pct = Math.round(f.alpha * 100);
  const alpha = f.alpha < 1 ? `-a${pct}` : '';
  if (f.C < 0.01 && f.L > 0.995) return free('--white' + alpha, taken);
  if (f.C < 0.01 && f.L < 0.03) return free('--black' + alpha, taken);
  const family = isNeutral(f) ? 'gray' : hueName(f.H);
  const steps = [...CANDIDATE_STEPS].sort((a, b) => Math.abs(stepL(a) - f.L) - Math.abs(stepL(b) - f.L) || (a % 100 ? 1 : -1));
  const first = steps.find((s) => s % 50 === 0 && !taken.has(`--${family}-${s}${alpha}`)) ;
  const name = first && Math.abs(stepL(first) - f.L) < 0.06 ? `--${family}-${first}${alpha}` : `--${family}-${steps.find((s) => !taken.has(`--${family}-${s}${alpha}`))}${alpha}`;
  return free(name, taken);
}

function free(name, taken) {
  let n = name, i = 2;
  while (taken.has(n)) n = `${name}-${i++}`;
  taken.add(n);
  return n;
}

const fmtPx = (n) => `${+n.toFixed(2)}px`;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const firstFamily = (stack) => stack.split(',')[0].trim().replace(/^['"]|['"]$/g, '');

export function extract(model) {
  const { cfg } = model;
  const prim = [];
  const sem = [];
  const taken = new Set();
  const byLiteral = new Map(); // literal key → primitive name

  // --- colour primitives ----------------------------------------------------
  const colors = colorsOf(model);
  const colorTokens = [];
  for (const g of colors.groups.sort((a, b) => a.centre.facts.L - b.centre.facts.L)) {
    const f = g.centre.facts;
    const name = colorName(f, taken);
    const roles = {};
    for (const m of g.members) for (const [p, n] of Object.entries(m.props)) { const r = roleOfProp(p); roles[r] = (roles[r] ?? 0) + n; }
    const merged = g.members.slice(1).map((m) => m.value);
    const t = { name, value: f.hex, facts: f, count: g.count, roles, note: `${g.count} use${g.count > 1 ? 's' : ''}${merged.length ? `; merges ${merged.slice(0, 4).join(' ')}` : ''}` };
    colorTokens.push(t);
    for (const m of g.members) byLiteral.set(m.value, name);
  }
  const fams = (t) => t.name.replace(/^--/, '').replace(/-a\d+$/, '').replace(/-\d+(-\d+)?$/, '');
  colorTokens.sort((a, b) => (fams(a) === fams(b) ? b.facts.L - a.facts.L : fams(a) < fams(b) ? -1 : 1));
  for (const t of colorTokens) prim.push({ section: 'colour', name: t.name, value: t.value, note: t.note });

  // --- colour semantics -----------------------------------------------------
  const opaque = colorTokens.filter((t) => t.facts.alpha === 1);
  const neutral = opaque.filter((t) => isNeutral(t.facts));
  const chroma = opaque.filter((t) => !isNeutral(t.facts) && t.facts.C >= 0.04);
  const onPage = (prop) => model.occ.filter((o) => o.lit.kind === 'color' && /^(html|body|:root)$/.test((o.sel ?? '').trim()) && prop.test(o.prop)).map((o) => byLiteral.get(o.lit.hex))[0];
  const use = (t, r) => t.roles[r] ?? 0;
  const pageBg = opaque.find((t) => t.name === onPage(/^background/)) ?? [...neutral].sort((a, b) => use(b, 'bg') - use(a, 'bg'))[0];
  const dark = pageBg ? pageBg.facts.L < 0.5 : false;
  const set = (name, ref, why) => {
    if (!ref || sem.some((s) => s.name === name)) return;
    const r = ref.name ?? ref;
    sem.push({ section: CONTRACT.find((c) => c.name === name)?.group ?? 'colour', name, value: r.startsWith('--') ? `var(${r})` : r, note: why });
  };

  if (pageBg) set('--surface', pageBg, 'the page background');
  const otherBg = neutral.filter((t) => t !== pageBg && use(t, 'bg') > 0).sort((a, b) => use(b, 'bg') - use(a, 'bg'));
  const lighter = otherBg.filter((t) => t.facts.L > pageBg?.facts.L);
  const darker = otherBg.filter((t) => t.facts.L < pageBg?.facts.L);
  set('--surface-raised', dark ? lighter[0] : lighter[0] ?? darker[0], 'most used background after the page');
  set('--surface-sunken', dark ? darker[0] : darker.find((t) => t !== (lighter[0] ?? darker[0])), 'a background a step into the page');

  // Body text: what body/html says, else the most used text colour that reads on the page.
  const readable = (t) => !pageBg || Math.abs(t.facts.L - pageBg.facts.L) > 0.25;
  const texts = neutral.filter((t) => use(t, 'text') > 0 && readable(t)).sort((a, b) => use(b, 'text') - use(a, 'text'));
  const bodyText = opaque.find((t) => t.name === onPage(/^color$/));
  if (bodyText) texts.splice(texts.indexOf(bodyText) >>> 0, texts.includes(bodyText) ? 1 : 0), texts.unshift(bodyText);
  if (texts[0]) set('--text', texts[0], bodyText ? 'the body text colour' : 'most used text colour');
  const towardPage = texts.slice(1).filter((t) => (dark ? t.facts.L < texts[0].facts.L : t.facts.L > texts[0].facts.L));
  set('--text-muted', towardPage[0], 'second text colour');
  const muted = towardPage[0];
  set('--text-faint', muted && towardPage.slice(1).find((t) => (dark ? t.facts.L < muted.facts.L : t.facts.L > muted.facts.L)), 'a text colour fainter than muted');

  const borders = opaque.concat(colorTokens.filter((t) => t.facts.alpha < 1)).filter((t) => use(t, 'border') > 0 && isNeutral(t.facts)).sort((a, b) => use(b, 'border') - use(a, 'border'));
  if (borders[0]) set('--border', borders[0], 'most used border colour');
  const strong = borders.slice(1).find((t) => Math.abs(t.facts.L - (pageBg?.facts.L ?? 1)) > Math.abs(borders[0].facts.L - (pageBg?.facts.L ?? 1)));
  set('--border-strong', strong, 'a border further from the page');

  const total = (t) => t.count;
  const near = (t, lo, hi) => (lo < hi ? t.facts.H >= lo && t.facts.H < hi : t.facts.H >= lo || t.facts.H < hi);
  const isRed = (t) => near(t, 0, 45) || near(t, 345, 360);
  const isGreen = (t) => near(t, 120, 175);
  const isAmber = (t) => near(t, 55, 110);
  const byUse = [...chroma].sort((a, b) => total(b) - total(a));
  const accent = byUse.find((t) => !isRed(t) && !isGreen(t)) ?? byUse[0];
  if (accent) {
    set('--accent', accent, 'most used colour that is not grey');
    const hover = byUse.find((t) => t !== accent && hueName(t.facts.H) === hueName(accent.facts.H) && Math.abs(t.facts.L - accent.facts.L) < 0.15);
    set('--accent-hover', hover, 'the accent’s nearest sibling');
    // Text on the accent: what the project puts on it, else white unless the accent is pale.
    const seen = {};
    const byRule = new Map();
    for (const o of model.occ) if (o.lit.kind === 'color') { const k = `${o.file}|${o.sel}|${o.media}`; if (!byRule.has(k)) byRule.set(k, []); byRule.get(k).push(o); }
    for (const list of byRule.values()) {
      if (!list.some((o) => /^background/.test(o.prop) && byLiteral.get(o.lit.hex) === accent.name)) continue;
      for (const o of list) if (o.prop === 'color') { const n = byLiteral.get(o.lit.hex); seen[n] = (seen[n] ?? 0) + 1; }
    }
    const top = Object.entries(seen).sort((a, b) => b[1] - a[1])[0]?.[0];
    set('--text-on-accent', top ?? (accent.facts.L < 0.75 ? opaque.find((t) => t.facts.L > 0.97) ?? '#ffffff' : texts[0] ?? '#111111'), top ? 'what the project sets on the accent' : 'reads on the accent');
  }
  set('--danger', byUse.find((t) => t !== accent && isRed(t)), 'most used red');
  set('--success', byUse.find((t) => t !== accent && isGreen(t)), 'most used green');
  set('--warning', byUse.find((t) => t !== accent && isAmber(t)), 'most used amber');

  // --- spacing, radius, type size -------------------------------------------
  const roleRules = (role) => model.occ.filter((o) => ROLES[role] && new RegExp(`[.\\-_](${ROLES[role].source.slice(2, -2)})\\b`, 'i').test(o.sel ?? ''));
  for (const [cat, prefix, section] of [['space', '--space-', 'space'], ['radius', '--radius-', 'shape'], ['font-size', '--font-size-', 'type']]) {
    const sc = scaleOf(model, cat);
    const snap = cat === 'font-size' ? 0.5 : cfg.snap;
    const groups = cluster(sc.items, (a, b) => Math.abs(a.value - b.value) <= snap);
    const kept = new Map();
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      let v = g.centre.value;
      const onGrid = Math.round(v / sc.grid) * sc.grid;
      if (cat !== 'font-size' && Math.abs(onGrid - v) <= cfg.snap && onGrid > 0) v = onGrid;
      // A member the step moved out of reach stands on its own.
      const far = g.members.filter((m) => Math.abs(m.value - v) > snap);
      if (far.length) {
        g.members = g.members.filter((m) => !far.includes(m));
        g.count = g.members.reduce((n, m) => n + m.count, 0);
        for (const m of far) groups.push({ centre: m, members: [m], count: m.count });
      }
      if (cat === 'radius' && v >= 500) { for (const m of g.members) byLiteral.set(`${cat}:${m.value}`, '--radius-full'); continue; }
      if (g.count < 2 && v % sc.grid !== 0 && cat !== 'font-size') continue; // a one-off off the grid is a value to snap, not a step
      const name = `${prefix}${String(+v.toFixed(2)).replace('.', '_')}`;
      if (!kept.has(name)) kept.set(name, { v, count: 0, members: [] });
      kept.get(name).count += g.count;
      kept.get(name).members.push(...g.members.map((m) => m.value));
    }
    if (cat === 'space') for (const s of KIT_SPACE) if (![...kept.values()].some((k) => k.v === s)) kept.set(`--space-${s}`, { v: s, count: 0, members: [], derived: true });
    for (const [name, k] of [...kept].sort((a, b) => a[1].v - b[1].v)) {
      prim.push({ section, name, value: fmtPx(k.v), note: k.derived ? 'derived: the kit’s gap step' : `${k.count} use${k.count > 1 ? 's' : ''}${k.members.some((m) => m !== k.v) ? `; snaps ${k.members.filter((m) => m !== k.v).map(fmtPx).join(' ')}` : ''}` });
      for (const m of k.members) byLiteral.set(`${cat}:${m}`, name);
    }
    if (cat === 'radius') {
      prim.push({ section, name: '--radius-full', value: '999px', note: 'pills and circles' });
      const mostIn = (role) => { const t = {}; for (const o of roleRules(role)) if (o.lit.cat === 'radius') { const n = byLiteral.get(`radius:${Math.abs(o.lit.px)}`); if (n) t[n] = (t[n] ?? 0) + 1; } return Object.entries(t).sort((a, b) => b[1] - a[1])[0]?.[0]; };
      const common = [...kept].sort((a, b) => b[1].count - a[1].count).map(([n]) => n);
      set('--radius-control', mostIn('button') ?? mostIn('field') ?? common.find((n) => kept.get(n).v <= 12), 'most used radius on buttons and fields');
      set('--radius-card', mostIn('card') ?? mostIn('dialog') ?? common.find((n) => kept.get(n).v > 8 && kept.get(n).v <= 32), 'most used radius on cards and dialogs');
    }
    if (cat === 'font-size') {
      const order = [...kept].sort((a, b) => b[1].count - a[1].count);
      const bodyPx = model.occ.find((o) => o.lit.cat === 'font-size' && /^(html|body)$/.test((o.sel ?? '').trim()))?.lit.px;
      const body = order.find(([, k]) => k.v === bodyPx) ?? order.find(([, k]) => k.v >= 13 && k.v <= 18);
      if (body) {
        set('--font-size-body', body[0], bodyPx === body[1].v ? 'the body size' : 'most used size between 13 and 18px');
        set('--font-size-small', order.find(([, k]) => k.v < body[1].v && k.v >= 10)?.[0], 'most used size below body');
        set('--font-size-title', order.find(([, k]) => k.v >= body[1].v * 1.2 && k.v <= 32)?.[0], 'most used size a step above body');
      }
    }
  }

  // --- fonts, weights, shadows, motion -------------------------------------
  const fonts = new Map();
  for (const o of model.occ) if (o.lit.kind === 'font') {
    const fam = firstFamily(o.lit.raw);
    if (!fonts.has(fam)) fonts.set(fam, { stack: o.lit.raw, count: 0, display: 0 });
    const e = fonts.get(fam);
    e.count++;
    if (/\bh[1-3]\b|title|heading|display|hero/i.test(o.sel ?? '')) e.display++;
  }
  const fontList = [...fonts].sort((a, b) => b[1].count - a[1].count);
  for (const [fam, e] of fontList) { const name = free(`--font-${slug(fam) || 'family'}`, taken); e.name = name; prim.push({ section: 'type', name, value: e.stack, note: `${e.count} use${e.count > 1 ? 's' : ''}` }); }
  const mono = fontList.find(([f, e]) => /mono|courier|consolas|menlo|code/i.test(f + e.stack));
  const ui = fontList.find((x) => x !== mono);
  if (ui) set('--font-ui', ui[1].name, 'most used family');
  const display = fontList.filter((x) => x !== mono && x !== ui).sort((a, b) => b[1].display - a[1].display)[0];
  if (display?.[1].display) set('--font-display', display[1].name, 'the family headings use');
  if (mono) set('--font-mono', mono[1].name, 'the monospace family');

  const weights = new Map();
  for (const o of model.occ) if (o.lit.kind === 'weight') weights.set(o.lit.n, (weights.get(o.lit.n) ?? 0) + 1);
  for (const [w, n] of [...weights].sort((a, b) => a[0] - b[0])) prim.push({ section: 'type', name: `--weight-${w}`, value: String(w), note: `${n} use${n > 1 ? 's' : ''}` });
  const strongW = [...weights].filter(([w]) => w >= 500).sort((a, b) => b[1] - a[1])[0];
  if (strongW) set('--weight-strong', `--weight-${strongW[0]}`, 'most used bold weight');

  const shadows = new Map();
  for (const o of model.occ) if (o.lit.kind === 'shadow') { if (!shadows.has(o.lit.norm)) shadows.set(o.lit.norm, { raw: o.lit.raw, count: 0 }); shadows.get(o.lit.norm).count++; }
  const blurOf = (s) => Math.max(0, ...[...s.matchAll(/(-?[\d.]+)px/g)].map((m) => Math.abs(parseFloat(m[1]))));
  const shadowList = [...shadows.values()].sort((a, b) => blurOf(a.raw) - blurOf(b.raw));
  shadowList.forEach((s, i) => { s.name = `--shadow-${i + 1}`; prim.push({ section: 'shape', name: s.name, value: s.raw, note: `${s.count} use${s.count > 1 ? 's' : ''}` }); byLiteral.set(`shadow:${[...shadows].find(([, v]) => v === s)[0]}`, s.name); });
  if (shadowList.length) {
    set('--shadow-raised', [...shadowList].sort((a, b) => b.count - a.count)[0].name, 'most used shadow');
    if (shadowList.length > 1) set('--shadow-overlay', shadowList[shadowList.length - 1].name, 'the deepest shadow');
  }

  const durations = new Map();
  for (const o of model.occ) if (o.lit.kind === 'time') durations.set(o.lit.ms, (durations.get(o.lit.ms) ?? 0) + 1);
  for (const [ms, n] of [...durations].sort((a, b) => a[0] - b[0])) prim.push({ section: 'motion', name: `--duration-${Math.round(ms)}`, value: `${Math.round(ms)}ms`, note: `${n} use${n > 1 ? 's' : ''}` });
  const fast = [...durations].filter(([ms]) => ms <= 200 && ms > 0).sort((a, b) => b[1] - a[1])[0];
  const base = [...durations].filter(([ms]) => ms > 200 && ms <= 500).sort((a, b) => b[1] - a[1])[0];
  if (fast) set('--duration-fast', `--duration-${Math.round(fast[0])}`, 'most used short duration');
  if (base) set('--duration-base', `--duration-${Math.round(base[0])}`, 'most used open/close duration');

  // --- what the project never says: derived from the contract ----------------
  for (const c of CONTRACT) {
    if (sem.some((s) => s.name === c.name) || prim.some((p) => p.name === c.name)) continue;
    if (c.name === '--text-on-accent') { sem.push({ section: 'colour', name: c.name, value: '#ffffff', note: 'derived' }); continue; }
    if (c.name === '--surface' || c.name === '--text' || c.name === '--accent') {
      const v = { '--surface': dark ? '#111111' : '#ffffff', '--text': dark ? '#f2f2f2' : '#1a1a1a', '--accent': '#2563eb' }[c.name];
      sem.push({ section: 'colour', name: c.name, value: v, note: 'derived: the project has none' });
      continue;
    }
    if (c.derive) sem.push({ section: c.group, name: c.name, value: c.derive, note: 'derived' });
  }
  const order = CONTRACT.map((c) => c.name);
  sem.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  return { primitives: prim, semantic: sem, dark, byLiteral };
}

const SECTIONS = ['colour', 'space', 'shape', 'type', 'motion'];

export function toCss(list, header) {
  const lines = [header, '', ':root {'];
  for (const sec of SECTIONS) {
    const items = list.filter((t) => t.section === sec);
    if (!items.length) continue;
    lines.push(`  /* --- ${sec} ${'-'.repeat(Math.max(3, 66 - sec.length))} */`);
    const w = Math.min(28, Math.max(...items.map((t) => t.name.length)) + 1);
    for (const t of items) lines.push(`  ${(t.name + ':').padEnd(w + 1)}${t.value};${t.note ? ` /* ${t.note} */` : ''}`);
    lines.push('');
  }
  if (lines[lines.length - 1] === '') lines.pop();
  lines.push('}', '');
  return lines.join('\n');
}

// W3C Design Tokens (DTCG) JSON, for Figma plugins and Style Dictionary.
export function toDtcg({ primitives, semantic }) {
  const type = (t) => (t.section === 'colour' ? 'color' : t.section === 'motion' ? (t.name.includes('ease') ? 'cubicBezier' : 'duration') : t.name.startsWith('--font-size') ? 'dimension' : t.name.startsWith('--font') ? 'fontFamily' : t.name.startsWith('--weight') ? 'fontWeight' : t.name.startsWith('--shadow') ? 'shadow' : 'dimension');
  const ref = (v) => v.replace(/var\((--[\w-]+)\)/g, (_, n) => `{${n.slice(2)}}`);
  const out = { primitive: {}, semantic: {} };
  for (const t of primitives) out.primitive[t.name.slice(2)] = { $type: type(t), $value: t.value, ...(t.note ? { $description: t.note } : {}) };
  for (const t of semantic) out.semantic[t.name.slice(2)] = { $type: type(t), $value: ref(t.value).replace(/^\{([\w-]+)\}$/, (_, n) => `{${semantic.some((s) => s.name === '--' + n) ? 'semantic' : 'primitive'}.${n}}`), ...(t.note ? { $description: t.note } : {}) };
  return JSON.stringify(out, null, 2) + '\n';
}
