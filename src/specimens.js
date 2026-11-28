// Specimens: one static page with every token and every part, wearing the
// project's own token files, so the whole system can be seen at once.
import fs from 'node:fs';
import path from 'node:path';
import { tokenIndex } from './tokens.js';
import { KIT, PARTS } from './kit.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const DEMO = {
  button: `<div class="actions" style="justify-content:flex-start"><button class="btn primary">Save changes</button><button class="btn">Duplicate</button><button class="btn quiet">Not now</button><button class="btn danger">Delete</button><button class="btn small">Small</button><button class="icon-btn" aria-label="More"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button></div>`,
  field: `<div class="stack" style="max-width:360px"><label class="field"><span class="label">Email</span><input class="input" type="email" placeholder="you@example.com"><span class="hint">We never share it.</span></label><label class="field invalid"><span class="label">Name</span><input class="input" value="?"><span class="hint">Use at least two letters.</span></label><label class="field"><span class="label">Plan</span><select class="input"><option>Starter</option><option>Team</option></select></label><label class="check"><input type="checkbox" checked><span>Email me when someone replies, including replies to threads I follow</span></label></div>`,
  card: `<div class="card" style="max-width:360px"><div class="card-head"><h3>Weekly digest</h3><p>Every Monday at 9:00</p></div><div class="inset">Inner boxes keep a concentric corner.</div><div class="actions"><button class="btn quiet">Skip</button><button class="btn primary">Turn on</button></div></div>`,
  pill: `<div class="row"><span class="pill">Draft</span><span class="pill accent"><span class="dot"></span>Live</span><span class="pill success">Paid</span><span class="pill warning">Due soon</span><span class="pill danger">Failed</span><span class="row tight">Comments <span class="count">12</span></span></div>`,
  dropdown: `<div style="min-height:200px"><div class="dropdown"><button class="btn" aria-haspopup="menu" aria-expanded="true">Sort by</button><div class="menu" role="menu"><button class="menu-item" role="menuitemradio" aria-checked="true">Newest</button><button class="menu-item" role="menuitemradio">Oldest</button><div class="menu-sep"></div><button class="menu-item" role="menuitem">Reset</button></div></div></div>`,
  toast: `<div class="toast" style="animation:none">Link copied <button class="btn">Undo</button></div>`,
  sheet: `<dialog class="sheet" open style="position:static;margin:0;animation:none"><header class="sheet-head"><h2>Rename project</h2><button class="icon-btn sheet-close" aria-label="Close">×</button></header><label class="field"><span class="label">Name</span><input class="input" value="Patchwork"></label><footer class="actions"><button class="btn quiet">Cancel</button><button class="btn primary">Rename</button></footer></dialog>`,
};

export function specimens(model) {
  const tokens = tokenIndex(model);
  const css = [...model.tokenFiles].map((f) => `/* ${f} */\n` + fs.readFileSync(path.join(model.root, f), 'utf8').replace(/@import[^;]+;/g, '')).join('\n');
  const partsDir = path.join(model.root, model.cfg.parts);
  const kitDir = model.foundation?.dir ?? KIT;
  const ejected = new Set(model.cfg.ejected ?? []);
  const parts = Object.entries(PARTS).map(([name, files]) => {
    const own = path.join(partsDir, files[0]);
    const mine = fs.existsSync(own) && (ejected.has(name) || !model.foundation);
    const from = mine ? (model.foundation ? 'ejected' : 'project') : model.foundation ? 'foundation' : 'kit';
    return { name, from, css: fs.readFileSync(mine ? own : path.join(kitDir, 'parts', files[0]), 'utf8') };
  });
  const noTokens = !tokens.some((t) => !t.external);
  // The foundation's theme sits underneath (layered); the project's tokens go on top.
  const kitTokens = model.foundation || noTokens ? fs.readFileSync(path.join(kitDir, 'tokens.css'), 'utf8') : '';
  const themed = (noTokens && !model.foundation) || /data-theme|prefers-color-scheme:\s*dark/.test(css) || (model.foundation && !css);

  const shown = tokens.filter((t) => !t.external || noTokens);
  const colors = shown.filter((t) => t.color);
  const sem = colors.filter((t) => t.semantic);
  const prim = colors.filter((t) => !t.semantic);
  const lengths = (cat) => shown.filter((t) => t.cat === cat && t.px != null).sort((a, b) => a.px - b.px);
  const swatch = (t) => `<figure class="dr-sw"><span style="background:var(${t.name})"></span><figcaption><b>${esc(t.name)}</b><code>${esc(t.semantic ? t.raw : t.value)}</code></figcaption></figure>`;

  const sections = [
    sem.length && `<section><h2>Colour · semantic</h2><p class="dr-note">What each colour is for. Parts read these.</p><div class="dr-grid">${sem.map(swatch).join('')}</div></section>`,
    prim.length && `<section><h2>Colour · primitives</h2><p class="dr-note">Raw values, named for what they are.</p><div class="dr-grid">${prim.map(swatch).join('')}</div></section>`,
    lengths('space').length && `<section><h2>Space</h2>${lengths('space').map((t) => `<div class="dr-row"><code>${esc(t.name)}</code><span class="dr-bar" style="width:var(${t.name})"></span><small>${t.px}px</small></div>`).join('')}</section>`,
    lengths('radius').length && `<section><h2>Radius</h2><div class="dr-grid">${lengths('radius').map((t) => `<figure class="dr-rad"><span style="border-radius:var(${t.name})"></span><figcaption><b>${esc(t.name)}</b><code>${esc(t.value)}</code></figcaption></figure>`).join('')}</div></section>`,
    lengths('font-size').length && `<section><h2>Type sizes</h2>${lengths('font-size').map((t) => `<div class="dr-row"><code>${esc(t.name)}</code><span style="font-size:var(${t.name})">The quick brown fox</span><small>${t.px}px</small></div>`).join('')}</section>`,
    shown.some((t) => t.font) && `<section><h2>Families</h2>${shown.filter((t) => t.font).map((t) => `<div class="dr-row"><code>${esc(t.name)}</code><span style="font-family:var(${t.name});font-size:22px">Sphinx of black quartz, judge my vow</span></div>`).join('')}</section>`,
    shown.some((t) => t.shadow) && `<section><h2>Shadows</h2><div class="dr-grid">${shown.filter((t) => t.shadow).map((t) => `<figure class="dr-sh"><span style="box-shadow:var(${t.name})"></span><figcaption><b>${esc(t.name)}</b></figcaption></figure>`).join('')}</div></section>`,
    `<section><h2>Parts</h2><p class="dr-note">${model.foundation ? `The foundation's parts (${esc(model.foundation.version)}) in this project's tokens${ejected.size ? '; <em>ejected</em> ones are the project’s own copies' : ''}.` : 'Parts marked <em>kit</em> come from the Designrail foundation: install it (<code>npm i -D @rickycourtes/designrail</code>) and import <code>@rickycourtes/designrail/foundation.css</code>.'}</p>${parts.filter((p) => DEMO[p.name]).map((p) => `<div class="dr-part"><h3>${p.name}<span class="dr-tag">${p.from}</span></h3><div class="dr-stage">${DEMO[p.name]}</div></div>`).join('')}</section>`,
  ].filter(Boolean);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(path.basename(model.root))} · design system</title>
<style>
@layer designrail.tokens, designrail.base, designrail.parts;
${kitTokens}
${css}
${parts.map((p) => `/* part: ${p.name} (${p.from}) */\n${p.css}`).join('\n')}
/* --- specimen chrome: reads the project's tokens, with fallbacks --- */
:root { --dr-bg: var(--surface, #fff); --dr-fg: var(--text, #111); --dr-mute: var(--text-muted, #666); --dr-rim: var(--border, #e5e5e5); --dr-font: var(--font-ui, system-ui, sans-serif); }
body { margin: 0; background: var(--dr-bg); color: var(--dr-fg); font: 15px/1.5 var(--dr-font); }
.dr-top { position: sticky; top: 0; z-index: 10; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 32px; background: color-mix(in srgb, var(--dr-bg) 86%, transparent); backdrop-filter: blur(12px); border-bottom: 1px solid var(--dr-rim); }
.dr-top h1 { margin: 0; font-size: 18px; } .dr-top p { margin: 0; color: var(--dr-mute); font-size: 13px; }
.dr-top button { height: 36px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--dr-rim); background: transparent; color: var(--dr-fg); font: inherit; cursor: pointer; }
main { max-width: 1080px; margin: 0 auto; padding: 32px; display: grid; gap: 48px; }
section > h2 { margin: 0 0 4px; font-size: 20px; } .dr-note { margin: 0 0 16px; color: var(--dr-mute); font-size: 13px; }
.dr-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 16px; }
figure { margin: 0; display: grid; gap: 8px; } figcaption { display: grid; gap: 2px; font-size: 12px; } figcaption b { font-weight: 600; word-break: break-all; } figcaption code, .dr-row code, .dr-row small { color: var(--dr-mute); font-size: 12px; word-break: break-all; }
.dr-sw span { height: 64px; border-radius: 10px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dr-fg) 12%, transparent); background-image: none; }
.dr-rad span { width: 72px; height: 72px; background: color-mix(in srgb, var(--dr-fg) 10%, transparent); }
.dr-sh span { height: 72px; border-radius: 12px; background: var(--dr-bg); margin: 8px; }
.dr-row { display: grid; grid-template-columns: 180px 1fr 60px; align-items: center; gap: 16px; padding: 6px 0; border-bottom: 1px solid var(--dr-rim); }
.dr-bar { height: 12px; border-radius: 3px; background: var(--accent, #2563eb); min-width: 1px; }
.dr-part { display: grid; gap: 8px; margin-bottom: 24px; } .dr-part > h3 { margin: 0; font-size: 14px; display: flex; gap: 8px; align-items: center; text-transform: capitalize; }
.dr-tag { font-size: 11px; font-weight: 500; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--dr-rim); color: var(--dr-mute); text-transform: none; }
.dr-stage { padding: 24px; border: 1px solid var(--dr-rim); border-radius: 14px; background: var(--surface-sunken, transparent); }
</style>
</head>
<body>
<header class="dr-top"><div><h1>${esc(path.basename(model.root))} design system</h1><p>${tokens.filter((t) => !t.external).length} tokens from ${model.tokenFiles.size} token file${model.tokenFiles.size === 1 ? '' : 's'}${model.foundation ? ` on foundation ${esc(model.foundation.version)}` : noTokens ? ' (none yet: showing the foundation’s defaults)' : ''} · generated by Designrail</p></div>${themed ? '' : '<!-- no dark theme in the token files -->'}<button ${themed ? '' : 'hidden '}onclick="const r=document.documentElement;r.dataset.theme=r.dataset.theme==='dark'?'light':'dark'">Light / dark</button></header>
<main>
${sections.join('\n')}
</main>
</body>
</html>
`;
}
