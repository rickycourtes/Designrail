// Terminal and HTML output. Colour only on a TTY and never with NO_COLOR.
const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (n) => (s) => (tty ? `\x1b[${n}m${s}\x1b[0m` : String(s));
export const bold = c(1), dim = c(2), red = c(31), green = c(32), yellow = c(33), cyan = c(36);
const swatch = (hex) => (tty ? `\x1b[48;2;${parseInt(hex.slice(1, 3), 16)};${parseInt(hex.slice(3, 5), 16)};${parseInt(hex.slice(5, 7), 16)}m  \x1b[0m` : '');
const bar = (n, of, w = 20) => { const k = Math.round((n / of) * w); return (n / of >= 0.7 ? green : n / of >= 0.4 ? yellow : red)('█'.repeat(k)) + dim('░'.repeat(w - k)); };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function auditText(a, model, { limit = 6 } = {}) {
  const out = [];
  const p = (...s) => out.push(s.join(''));
  const grade = a.score >= 80 ? green : a.score >= 50 ? yellow : red;
  p(bold('designrail audit'), dim(` · ${model.files.length} files · ${a.tokenFiles.length ? `tokens in ${a.tokenFiles.join(', ')}` : 'no token files yet'}`));
  p('');
  p('  ', bold('Design system health '), grade(bold(`${a.score}/100`)));
  for (const [k, v] of Object.entries(a.breakdown)) {
    p('  ', k.padEnd(12), bar(v.score, v.of), ' ', `${v.score}/${v.of}`.padStart(5), '  ', dim(v.note));
    for (const t of v.top ?? []) p(' '.repeat(41), yellow('→ '), t.what, dim(` ×${t.count}${t.at ? '  ' + t.at : ''}`));
  }
  if (a.counted.total || a.counted.neutral) {
    const by = Object.entries(a.counted.by).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${n} ${k}`).join(' + ');
    p('  ', dim(`${plural(a.counted.total, 'design value')}${by ? ` = ${by}` : ''}`));
    if (a.counted.neutral) p('  ', dim(`not counted: ${a.counted.neutral} with no design value (0, auto, inherit, none…)`));
  }
  if (a.unchecked?.length) p('  ', yellow(`Not checked: ${plural(a.unchecked.length, 'rule')} need a look`), dim(` · ${a.unchecked.join(', ')}`));
  p('');

  if (!a.colors.items.length) p(bold('Colours'), dim(' · none hard-coded'));
  else p(bold('Colours'), dim(` · ${a.colors.items.length} distinct hard-coded, ${a.colors.groups.length} after merging near-identical`));
  for (const g of a.colors.near.slice(0, limit)) p('  ', g.members.map((m) => `${swatch(m.value)} ${m.value}`).join('  '), dim(`  ${g.count} uses: look the same, pick one`));
  if (a.colors.near.length > limit) p(dim(`  … ${a.colors.near.length - limit} more groups`));

  for (const [cat, s] of Object.entries(a.scales)) {
    if (!s.items.length) continue;
    p(bold(cat[0].toUpperCase() + cat.slice(1)), dim(` · ${s.items.length} distinct values${cat !== 'font-size' ? `, ${s.offGrid.length} off the ${s.grid}px grid` : ''}`));
    p('  ', s.items.slice(0, 16).map((i) => `${+i.value.toFixed(2)}${dim('×' + i.count)}`).join('  '));
    if (cat !== 'font-size' && s.offGrid.length) p('  ', yellow('off grid: '), s.offGrid.slice(0, 10).map((i) => `${+i.value.toFixed(2)}px ${dim(i.at[0])}`).join(', '));
  }
  const other = [['Font families', a.fonts], ['Font weights', a.weights], ['Shadows', a.shadows], ['Durations', a.durations], ['z-index', a.z]];
  for (const [label, list] of other) if (list.length) p(bold(label), dim(` · ${list.length} distinct: `), list.slice(0, 6).map((i) => `${String(i.value).slice(0, 40)}${dim('×' + i.count)}`).join(', '));
  p('');

  if (!a.blocks.groups.length && !a.blocks.near.length) p(bold('Duplicate rule blocks'), dim(' · none'));
  else p(bold('Duplicate rule blocks'), dim(` · ${plural(a.blocks.groups.length, 'group')} identical, ${plural(a.blocks.near.length, 'pair')} nearly`));
  for (const g of a.blocks.groups.slice(0, limit)) p('  ', cyan(g.rules.map((r) => r.sel).slice(0, 4).join('  ≡  ')), dim(`  ${g.decls.length} declarations · ${g.rules.map((r) => `${r.file}:${r.line}`).slice(0, 3).join(', ')}`));
  for (const n of a.blocks.near.slice(0, limit)) p('  ', cyan(`${n.a.sel}  ≈  ${n.b.sel}`), dim(`  ${Math.round(n.similarity * 100)}% · ${n.a.file}:${n.a.line}, ${n.b.file}:${n.b.line}`), n.diff.length ? dim(`  differs: ${n.diff.slice(0, 3).join(', ')}`) : '');
  p('');

  if (!a.parts.length) p(bold('Parts drawn more than one way'), dim(' · none'));
  else p(bold('Parts drawn more than one way'), dim(' · the same part under different class families'));
  for (const r of a.parts.slice(0, limit)) {
    p('  ', bold(r.role), dim(` · ${`${r.families.length} families`} → one part with variants: the foundation's ${{ button: '.btn', field: '.input', card: '.card', pill: '.pill', dialog: '.sheet', toast: '.toast', dropdown: '.menu' }[r.role]}`));
    for (const f of r.families.slice(0, 5)) p('    ', cyan(f.family.padEnd(17) + ' '), dim(`${[...f.classes].slice(0, 4).map((x) => (x[0] === '<' ? x : '.' + x)).join(' ')}  ${f.at[0]}`));
  }
  p('');

  const states = a.states ?? [];
  const short = states.filter((s) => s.missing.length);
  if (!states.length) p(bold('States'), dim(' · no interactive elements styled'));
  else if (!short.length) p(bold('States'), dim(` · all ${plural(states.length, 'interactive element')} have every state: default, hover, focus-visible, active, and disabled where it can be`));
  else p(bold('States'), dim(` · ${short.length} of ${plural(states.length, 'interactive element')} missing a state`));
  const mark = (s, k, label) => (s[k] ? green(label) : yellow(k === 'active' && s.sameAsHover ? 'active same as hover' : `no ${label}`));
  for (const s of short.slice(0, limit)) p('  ', cyan(s.el), dim(`  ${s.file}:${s.line}`), '  ', [mark(s, 'hover', 'hover'), mark(s, 'focus', 'focus-visible'), mark(s, 'active', 'active'), ...(s.needsDisabled ? [mark(s, 'disabled', 'disabled')] : [])].join(dim(' · ')));
  if (short.length > limit) p(dim(`  … ${short.length - limit} more: designrail check lists them all`));
  p('');

  if (!a.hacks.length) p(bold('Hacks'), dim(' · none'));
  else p(bold('Hacks'), dim(` · ${plural(a.hacks.length, 'block')} with a better way`));
  for (const h of a.hacks.slice(0, limit)) p('  ', yellow(h.rule), dim(`  ${h.file}:${h.line}`), '  ', h.msg);
  if (a.hacks.length > limit) p(dim(`  … ${a.hacks.length - limit} more: designrail check lists them all`));
  p('');

  if (!a.markup.exact.length && !a.markup.shape.length) p(bold('Repeated markup'), dim(' · none'));
  else p(bold('Repeated markup'), dim(` · ${plural(a.markup.exact.length, 'block')} copied as is, ${plural(a.markup.shape.length, 'structure')} repeated with different classes`));
  for (const m of a.markup.exact.slice(0, limit)) p('  ', cyan(m.label), dim(` (${m.size} elements: ${m.kids}) × ${m.count} in ${plural(m.files, 'file')} · ${m.at.slice(0, 3).join(', ')}`));
  for (const m of a.markup.shape.slice(0, Math.max(2, limit / 2))) p('  ', yellow(m.label), dim(` same shape, ${m.size} elements × ${m.count} · ${m.at.slice(0, 3).join(', ')}`));
  p('');
  p(dim('Next: '), model.foundation ? '' : 'npm i -D @rickycourtes/designrail  →  ', a.tokenFiles.length ? 'designrail fix  (preview)  →  designrail fix --write' : 'designrail extract  →  designrail fix  →  designrail check --install-hook');
  return out.join('\n');
}

export function hitsText(list, { title, limit = 40 } = {}) {
  const out = [];
  const by = {};
  for (const h of list) (by[h.rule] ??= []).push(h);
  if (title) out.push(bold(title));
  for (const [rule, hs] of Object.entries(by)) {
    const lvl = hs[0].level === 'error' ? red : yellow;
    out.push(`${lvl(rule)} ${dim(`· ${hs.length}`)}`);
    for (const h of hs.slice(0, limit)) out.push(`  ${dim(`${h.file}:${h.line}`)}  ${h.msg}`);
    if (hs.length > limit) out.push(dim(`  … ${hs.length - limit} more (--all)`));
  }
  return out.join('\n');
}

const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

export function auditHtml(a, model) {
  const name = esc(model.root.split('/').pop());
  const color = a.score >= 80 ? '#1f9d55' : a.score >= 50 ? '#c98a00' : '#d23c3c';
  const rows = (list, f) => list.map(f).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name} · designrail audit</title>
<style>
:root{--bg:#fbfbfa;--fg:#18181b;--mute:#6b6b74;--rim:#e7e7ea;--card:#fff;--accent:#2f6bff}
@media(prefers-color-scheme:dark){:root{--bg:#111113;--fg:#f2f2f3;--mute:#9a9aa3;--rim:#26262b;--card:#18181b;--accent:#6b95ff}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif}
main{max-width:1040px;margin:0 auto;padding:40px 24px;display:grid;gap:24px}
h1{margin:0;font-size:24px}h2{margin:0 0 12px;font-size:17px}.mute{color:var(--mute)}code{font:12.5px ui-monospace,Menlo,monospace}
.card{background:var(--card);border:1px solid var(--rim);border-radius:14px;padding:20px}
.head{display:flex;gap:24px;align-items:center}.ring{width:96px;height:96px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(${color} ${a.score * 3.6}deg,var(--rim) 0);flex:none}
.ring b{display:grid;place-items:center;width:76px;height:76px;border-radius:50%;background:var(--card);font-size:26px}
.bars{display:grid;gap:8px}.bar{display:grid;grid-template-columns:110px 1fr 56px;gap:12px;align-items:center;font-size:14px}
.track{height:8px;border-radius:4px;background:var(--rim);overflow:hidden}.track i{display:block;height:100%;background:var(--accent);border-radius:4px}
.sw{display:flex;flex-wrap:wrap;gap:8px}.chip{display:flex;align-items:center;gap:8px;padding:4px 10px 4px 4px;border:1px solid var(--rim);border-radius:999px;font-size:12.5px}.chip span{width:22px;height:22px;border-radius:50%;box-shadow:inset 0 0 0 1px rgb(0 0 0/.1)}
.group{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--rim)}
table{width:100%;border-collapse:collapse;font-size:13.5px}td,th{text-align:left;padding:8px 6px;border-bottom:1px solid var(--rim);vertical-align:top}th{color:var(--mute);font-weight:500}
.top{margin:-2px 0 8px 122px;padding:0;list-style:none;display:grid;gap:2px;font-size:12.5px}.top li::before{content:'→ ';color:#c98a00}
.vals{display:flex;flex-wrap:wrap;gap:6px}.val{padding:2px 8px;border-radius:6px;background:var(--rim);font-size:12.5px}.val.off{background:#c98a0033}
</style></head><body><main>
<div class="card head"><div class="ring"><b>${a.score}</b></div><div><h1>${name}</h1><p class="mute">${model.files.length} files scanned · ${a.hardcoded} hardcoded design values · ${a.tokenFiles.length ? 'tokens: ' + esc(a.tokenFiles.join(', ')) : 'no token files yet'}</p></div></div>
<div class="card"><h2>Health</h2><div class="bars">${rows(Object.entries(a.breakdown), ([k, v]) => `<div class="bar"><span>${k}</span><div class="track"><i style="width:${(v.score / v.of) * 100}%"></i></div><span>${v.score}/${v.of}</span></div><div class="mute" style="font-size:12.5px;margin:-4px 0 4px 122px">${esc(v.note)}</div>${(v.top ?? []).length ? `<ul class="top">${rows(v.top, (t) => `<li><code>${esc(t.what)}</code> <span class="mute">×${t.count}${t.at ? ' · ' + esc(t.at) : ''}</span></li>`)}</ul>` : ''}`)}</div>${a.counted.total || a.counted.neutral ? `<p class="mute" style="font-size:12.5px;margin:12px 0 0">${a.counted.total} design values${Object.keys(a.counted.by).length ? ' = ' + Object.entries(a.counted.by).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${n} ${k}`).join(' + ') : ''}${a.counted.neutral ? ` · not counted: ${a.counted.neutral} with no design value (0, auto, inherit, none…)` : ''}</p>` : ''}${a.unchecked?.length ? `<p style="font-size:12.5px;margin:8px 0 0"><b>Not checked: ${plural(a.unchecked.length, 'rule')} need a look.</b> <span class="mute">The score can't see ${a.unchecked.map((id) => `<code>${esc(id)}</code>`).join(', ')}.</span></p>` : ''}</div>
${a.colors.items.length ? `<div class="card"><h2>Colours <span class="mute">· ${a.colors.items.length} distinct hard-coded</span></h2>
${a.colors.near.length ? `<p class="mute">Near-identical groups: each could be one token.</p>${rows(a.colors.near, (g) => `<div class="group">${g.members.map((m) => `<span class="chip"><span style="background:${m.value}"></span>${m.value} <span class="mute">×${m.count}</span></span>`).join('')}</div>`)}` : ''}
<p class="mute">All colours by use</p><div class="sw">${rows(a.colors.items.slice(0, 80), (i) => `<span class="chip"><span style="background:${i.value}"></span>${i.value} <span class="mute">×${i.count}</span></span>`)}</div></div>` : '<div class="card"><h2>Colours <span class="mute">· none hard-coded</span></h2></div>'}
${Object.values(a.scales).some((s) => s.items.length) ? `<div class="card"><h2>Scales</h2>${rows(Object.entries(a.scales).filter(([, s]) => s.items.length), ([cat, s]) => `<p><b>${cat}</b> <span class="mute">· ${s.items.length} values${cat !== 'font-size' ? `, ${s.offGrid.length} off the ${s.grid}px grid` : ''}</span></p><div class="vals">${s.items.map((i) => `<span class="val ${cat !== 'font-size' && i.value % s.grid ? 'off' : ''}">${+i.value.toFixed(2)}px ×${i.count}</span>`).join('')}</div>`)}</div>` : '<div class="card"><h2>Scales <span class="mute">· none hard-coded</span></h2></div>'}
${a.blocks.groups.length + a.blocks.near.length ? `<div class="card"><h2>Duplicate rule blocks <span class="mute">· ${a.blocks.groups.length} identical groups, ${a.blocks.near.length} near pairs</span></h2><table><tr><th>Selectors</th><th>Declarations</th><th>Where</th></tr>
${rows(a.blocks.groups.slice(0, 40), (g) => `<tr><td><code>${esc(g.rules.map((r) => r.sel).join(' ≡ '))}</code></td><td>${g.decls.length}</td><td class="mute">${esc(g.rules.map((r) => `${r.file}:${r.line}`).join(', '))}</td></tr>`)}
${rows(a.blocks.near.slice(0, 40), (n) => `<tr><td><code>${esc(n.a.sel)} ≈ ${esc(n.b.sel)}</code> <span class="mute">${Math.round(n.similarity * 100)}%</span></td><td>${n.shared}</td><td class="mute">${esc(`${n.a.file}:${n.a.line}, ${n.b.file}:${n.b.line}`)}</td></tr>`)}</table></div>` : '<div class="card"><h2>Duplicate rule blocks <span class="mute">· none</span></h2></div>'}
${a.parts.length ? `<div class="card"><h2>Parts drawn more than one way</h2><table><tr><th>Part</th><th>Families</th><th>Where</th></tr>${rows(a.parts, (r) => `<tr><td><b>${r.role}</b></td><td>${r.families.map((f) => `<code>${esc(f.family)}</code> <span class="mute">(${[...f.classes].slice(0, 4).map((x) => esc(x[0] === '<' ? x : '.' + x)).join(' ')})</span>`).join('<br>')}</td><td class="mute">${r.families.map((f) => esc(f.at[0])).join('<br>')}</td></tr>`)}</table></div>` : '<div class="card"><h2>Parts drawn more than one way <span class="mute">· none</span></h2></div>'}
${(() => { const st = a.states ?? [], sh = st.filter((x) => x.missing.length); const cell = (x, k) => `<td>${x[k] ? '✓' : k === 'active' && x.sameAsHover ? '<b>same as hover</b>' : '<b>missing</b>'}</td>`; return `<div class="card"><h2>States <span class="mute">· ${sh.length ? `${sh.length} of ${plural(st.length, 'interactive element')} missing a state` : `all ${plural(st.length, 'interactive element')} have every state`}</span></h2>${sh.length ? `<table><tr><th>Element</th><th>Hover</th><th>Focus-visible</th><th>Active</th><th>Disabled</th><th>Where</th></tr>${rows(sh.slice(0, 60), (x) => `<tr><td><code>${esc(x.el)}</code></td>${cell(x, 'hover')}${cell(x, 'focus')}${cell(x, 'active')}${x.needsDisabled ? cell(x, 'disabled') : '<td class="mute">—</td>'}<td class="mute">${esc(`${x.file}:${x.line}`)}</td></tr>`)}</table>` : ''}</div>`; })()}
${a.hacks.length ? `<div class="card"><h2>Hacks <span class="mute">· ${plural(a.hacks.length, 'block')} with a better way</span></h2><table><tr><th>Rule</th><th>What, and instead</th><th>Where</th></tr>${rows(a.hacks.slice(0, 60), (h) => `<tr><td><code>${esc(h.rule)}</code></td><td>${esc(h.msg)}</td><td class="mute">${esc(`${h.file}:${h.line}`)}</td></tr>`)}</table></div>` : '<div class="card"><h2>Hacks <span class="mute">· none</span></h2></div>'}
${a.markup.exact.length + a.markup.shape.length ? `<div class="card"><h2>Repeated markup</h2><table><tr><th>Block</th><th>Copies</th><th>Where</th></tr>${rows(a.markup.exact.slice(0, 30), (m) => `<tr><td><code>${esc(m.label)}</code> <span class="mute">${m.size} elements: ${esc(m.kids)}</span></td><td>${m.count}</td><td class="mute">${esc(m.at.join(', '))}</td></tr>`)}${rows(a.markup.shape.slice(0, 15), (m) => `<tr><td><code>${esc(m.label)}</code> <span class="mute">same shape, other classes</span></td><td>${m.count}</td><td class="mute">${esc(m.at.join(', '))}</td></tr>`)}</table></div>` : '<div class="card"><h2>Repeated markup <span class="mute">· none</span></h2></div>'}
<p class="mute" style="text-align:center">Generated by designrail</p>
</main></body></html>`;
}
