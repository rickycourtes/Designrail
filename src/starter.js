// init --starter: wire the foundation into an app that already runs, so the
// next `npm run dev` is on designrail. It finds the app's own entry
// (src/main.*, src/index.*, or a Next.js app/layout.*) and adds the
// foundation's CSS, the project's theme and one start() call to it. It never
// creates a second entry, and it never edits a file that already loads the
// foundation.
import fs from 'node:fs';
import path from 'node:path';

const PKG = '@rickycourtes/designrail';
const EXTS = ['tsx', 'jsx', 'ts', 'js', 'mjs'];

export const THEME = `/* Your theme: this project's values for the foundation's token names.
   The foundation (${PKG}/foundation.css) already holds a complete
   default theme, light and dark, so the app looks finished with this file
   empty. Anything set here wins over the foundation.

   Setting these five is enough to make every part look like this project:
   every other colour (fills, borders, muted text, hover, raised and sunken
   surfaces) is derived from them. Uncomment and change them:

:root {
  --surface: #ffffff;
  --text: #111114;
  --accent: #2f6bff;
  --text-on-accent: #ffffff;
  --font-ui: system-ui, sans-serif;
}
*/
`;

const posix = (p) => p.split(path.sep).join('/');
const rel = (fromFile, to) => { const r = posix(path.relative(path.dirname(fromFile), to)); return r.startsWith('.') ? r : `./${r}`; };
const first = (root, names) => names.find((n) => fs.existsSync(path.join(root, n)));

// The app's entry: Next.js's root layout first (it has no main.*), then the
// Vite and Create React App ones.
export function findEntry(root) {
  const layout = first(root, ['src/app', 'app'].flatMap((d) => EXTS.map((e) => `${d}/layout.${e}`)));
  if (layout) return { kind: 'next', file: layout };
  const main = first(root, ['main', 'index'].flatMap((n) => EXTS.map((e) => `src/${n}.${e}`)));
  if (main) return { kind: 'module', file: main };
  return null;
}

function usesVite(root) {
  if (['js', 'mjs', 'ts', 'mts', 'cjs'].some((e) => fs.existsSync(path.join(root, `vite.config.${e}`)))) return true;
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    return !!{ ...pkg.dependencies, ...pkg.devDependencies }.vite;
  } catch { return false; }
}

// Lines go in before the file's first import, after any directive or comment
// that has to stay on top ('use client', /// <reference>).
function insertTop(text, lines) {
  const rows = text.split('\n');
  let at = rows.findIndex((l) => /^\s*import\b/.test(l));
  if (at < 0) { at = 0; while (at < rows.length && /^\s*(['"]use [\w ]+['"];?|\/\/.*|)\s*$/.test(rows[at])) at++; }
  rows.splice(at, 0, ...lines);
  return rows.join('\n');
}

// Global rules in a stylesheet the entry imports that set the look on :root,
// html or body outside a layer: they beat the foundation, so the app keeps
// its template's look until they go.
function overrides(root, entryFile, text) {
  const out = [];
  for (const [, spec] of text.matchAll(/^\s*import\s+['"](\.{1,2}\/[^'"]+\.css)['"]/gm)) {
    const file = posix(path.join(path.dirname(entryFile), spec));
    let css;
    try { css = fs.readFileSync(path.join(root, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); } catch { continue; }
    if (/@layer\b/.test(css)) continue;
    const props = new Set();
    for (const [, sel, body] of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      if (!/(^|[\s,]):root\b|(^|[\s,])(html|body)\b/.test(sel)) continue;
      for (const [, p] of body.matchAll(/(?:^|;)\s*(color|background(?:-color)?|font-family|font)\s*:/g)) props.add(p);
    }
    if (props.size) out.push(`${file} sets ${[...props].join(', ')} on :root/body, which wins over the foundation: delete those to see its look`);
  }
  return out;
}

export function starter(root, { theme = true, force = false } = {}) {
  const done = [], notes = [];
  const entry = findEntry(root);
  const base = fs.existsSync(path.join(root, 'src')) ? 'src' : '.';
  const themeFile = theme ? posix(path.join(base, 'styles', 'theme.css')) : null;
  if (themeFile && (!fs.existsSync(path.join(root, themeFile)) || force)) {
    fs.mkdirSync(path.join(root, path.dirname(themeFile)), { recursive: true });
    fs.writeFileSync(path.join(root, themeFile), THEME);
    done.push(themeFile);
  }

  const dev = usesVite(root) ? 'import.meta.env.DEV' : "process.env.NODE_ENV !== 'production'";
  const cssLines = (from) => [`import '${PKG}/foundation.css';`, ...(themeFile ? [`import '${rel(from, path.join(root, themeFile))}';`] : [])];
  const manual = (from) => [...cssLines(from), `import { start } from '${PKG}/foundation.js';`, `start({ checks: ${dev} });`];

  if (!entry) {
    notes.push('found no app entry (src/main.*, src/index.* or app/layout.*); add these to the file that starts your app:');
    return { done, notes, manual: manual(path.join(root, base, 'main.js')), themeFile, entry };
  }
  const entryPath = path.join(root, entry.file);
  const text = fs.readFileSync(entryPath, 'utf8');
  notes.push(...overrides(root, entry.file, text));
  if (text.includes(`${PKG}/foundation`)) {
    notes.push(`${entry.file} already loads the foundation; left as it is`);
    return { done, notes, manual: null, themeFile, entry };
  }

  if (entry.kind === 'module') {
    fs.writeFileSync(entryPath, insertTop(text, [...manual(entryPath), '']));
    done.push(entry.file);
    return { done, notes, manual: null, themeFile, entry };
  }

  // Next.js: the layout is a server component, so start() runs from a small
  // client component the layout renders inside <body>.
  const ts = /\.tsx?$/.test(entry.file);
  const client = posix(path.join(path.dirname(entry.file), `designrail-start.${ts ? 'tsx' : 'jsx'}`));
  const body = text.match(/<body\b[^>]*>/);
  if (!body) {
    notes.push(`${entry.file} has no <body>; add these to it, and render <DesignrailStart /> inside <body>:`);
    return { done, notes, manual: [...cssLines(entryPath), `import DesignrailStart from './designrail-start';`], themeFile, entry };
  }
  if (!fs.existsSync(path.join(root, client)) || force) {
    fs.writeFileSync(path.join(root, client), `'use client';
// designrail: every foundation part's behaviour, started once in the browser.
import { useEffect } from 'react';
import { start } from '${PKG}/foundation.js';

export default function DesignrailStart() {
  useEffect(() => start({ checks: ${dev} }), []);
  return null;
}
`);
    done.push(client);
  }
  const wired = insertTop(text, [...cssLines(entryPath), `import DesignrailStart from './designrail-start';`])
    .replace(/<body\b[^>]*>/, (m) => `${m}\n        <DesignrailStart />`);
  fs.writeFileSync(entryPath, wired);
  done.push(entry.file);
  return { done, notes, manual: null, themeFile, entry };
}
