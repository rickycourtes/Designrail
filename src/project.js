// Load a project: config, the file list, and every file analysed, from a
// stat-keyed cache when nothing changed and in worker threads when lots did.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { analyze, ALL_EXT } from './sources.js';

const PKG = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
export const VERSION = PKG.version;
export const OWN_KIT = fileURLToPath(new URL('../kit', import.meta.url));
const CACHE_VERSION = `${VERSION}-2`;

// Never project source, whatever the config says.
const ALWAYS = ['.git', '.designrail', 'node_modules'];

export const DEFAULT_CONFIG = {
  include: ['.'],
  exclude: ['node_modules', 'dist', 'build', 'out', 'coverage', '.git', '.next', '.nuxt', '.svelte-kit', '.output', '.vercel', '.turbo', '.cache', '.designrail', 'vendor', '**/*.min.*', '**/*.map'],
  // Token files: where the design system's custom properties are defined.
  tokens: ['tokens/primitives.css', 'tokens/semantic.css'],
  // Where `add` copies kit parts.
  parts: 'ui',
  // Specimen pages (globs): parts side by side on purpose, so not repeated markup.
  specimens: [],
  grid: 4,
  // ΔE OK below which two colours count as the same colour.
  colorTolerance: 0.01,
  // Lengths this close (px) snap to a token in `fix --snap`.
  snap: 1,
  // Outside token files, read semantic tokens only (primitive scales listed in allowPrimitives pass).
  semanticOnly: true,
  allowPrimitives: ['--space-', '--radius-', '--font-size-'],
  // Custom properties set from JS at runtime (resolve without a CSS definition).
  runtimeTokens: [],
  rules: { hardcoded: 'error', unresolved: 'error', 'primitive-direct': 'warn', 'duplicate-block': 'error', unused: 'warn', 'tracked-caps': 'warn', contract: 'warn', 'part-restyle': 'warn', redundant: 'warn', 'token-scope': 'error', 'rules-override': 'error',
    // Technique: hacks with a known better way (src/technique.js).
    'sibling-margin': 'warn', 'cancel-margin': 'warn', 'margin-math': 'warn', 'abs-center': 'warn', 'important-override': 'warn', 'specificity-hack': 'warn', 'viewport-vh': 'warn', 'padding-ratio': 'warn', 'float-layout': 'warn', 'sr-only-copy': 'warn',
    // The five interaction states are a hard rule, not a judgment call.
    'interaction-states': 'error',
    // A cut-off scroll view, or a page that scrolls sideways, is a broken layout.
    'scroll-inset': 'error', 'no-bleed': 'error',
    // A link is words in a line: never underlined, never a full-width bar.
    'link-underline': 'error', 'link-inline': 'error',
    // A link stretched over a card needs a z-index, or a masked sibling takes the press.
    'link-cover': 'error',
    // What animates in animates out, and the exit is never cut off by display: none.
    'animate-out': 'warn', 'animate-cutoff': 'warn' },
  maxFileBytes: 1_500_000,
  // Rule blocks count as duplicates only when they share this many declarations.
  duplicates: { minDeclarations: 3 },
};

export function loadConfig(root) {
  const file = path.join(root, 'designrail.config.json');
  let user = {};
  if (fs.existsSync(file)) {
    try { user = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Error(`designrail.config.json: ${e.message}`); }
  }
  const cfg = { ...DEFAULT_CONFIG, ...user, rules: { ...DEFAULT_CONFIG.rules, ...(user.rules ?? {}) }, duplicates: { ...DEFAULT_CONFIG.duplicates, ...(user.duplicates ?? {}) } };
  cfg.exists = fs.existsSync(file);
  cfg.loosened = loosened(user);
  return cfg;
}

// A project can turn a foundation rule up, never down: what in its config
// is laxer than DEFAULT_CONFIG. `check` and `audit` refuse to run on it.
const LEVEL = { off: 0, warn: 1, error: 2 };
function loosened(user) {
  const out = [];
  for (const [rule, level] of Object.entries(user.rules ?? {})) {
    const base = DEFAULT_CONFIG.rules[rule];
    if (base && (LEVEL[level] ?? 0) < LEVEL[base]) out.push(`rules.${rule} ${JSON.stringify(level)}`);
  }
  if (user.semanticOnly === false) out.push('semanticOnly false');
  for (const p of user.allowPrimitives ?? []) if (!DEFAULT_CONFIG.allowPrimitives.includes(p)) out.push(`allowPrimitives ${JSON.stringify(p)}`);
  const min = user.duplicates?.minDeclarations;
  if (min !== undefined && !(min <= DEFAULT_CONFIG.duplicates.minDeclarations)) out.push(`duplicates.minDeclarations ${min}`);
  return out;
}

// The one line `check` and `audit` exit 2 with, or null when nothing loosens.
export function loosenedError(cfg) {
  const l = cfg.loosened ?? [];
  if (!l.length) return null;
  return `designrail.config.json: ${l.join(', ')} ${l.length === 1 ? 'loosens a foundation rule' : 'loosen foundation rules'}; a project can turn a rule up, never down`;
}

// Merge keys into designrail.config.json (created when missing).
export function saveConfig(root, patch) {
  const file = path.join(root, 'designrail.config.json');
  let cur = {};
  try { cur = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* new */ }
  fs.writeFileSync(file, JSON.stringify({ ...cur, ...patch }, null, 2) + '\n');
}

// A file inside the config's `parts` folder.
export const inParts = (file, cfg) => Boolean(cfg.parts) && file.startsWith(cfg.parts.replace(/^\.\/|\/$/g, '') + '/');

// A specimen page (`specimens` globs): parts shown side by side on purpose.
export const isSpecimen = (file, cfg) => (cfg.specimens ?? []).some((g) => globRe(g).test(file));

export function globRe(g) {
  return new RegExp('(^|/)' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '(.*/)?').replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*') + '($|/)');
}

function gitignored(root) {
  const f = path.join(root, '.gitignore');
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !l.startsWith('!'))
    .map((l) => l.replace(/^\//, '').replace(/\/$/, ''));
}

export function listFiles(root, cfg) {
  const ex = [...new Set([...ALWAYS, ...cfg.exclude, ...gitignored(root)])].map(globRe);
  const out = [];
  const walk = (rel) => {
    let ents;
    try { ents = fs.readdirSync(path.join(root, rel), { withFileTypes: true }); } catch { return; }
    for (const d of ents) {
      const r = rel ? `${rel}/${d.name}` : d.name;
      if (ex.some((re) => re.test(r))) continue;
      if (d.isDirectory()) walk(r);
      else if (d.isFile() && ALL_EXT.test(d.name)) out.push(r);
    }
  };
  for (const inc of cfg.include) walk(inc === '.' ? '' : inc.replace(/\/$/, ''));
  return [...new Set(out)].sort();
}

function readCache(root) {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(root, '.designrail/cache.json'), 'utf8'));
    return c.v === CACHE_VERSION ? c.files : {};
  } catch { return {}; }
}

function writeCache(root, files) {
  try {
    fs.mkdirSync(path.join(root, '.designrail'), { recursive: true });
    const gi = path.join(root, '.designrail/.gitignore');
    if (!fs.existsSync(gi)) fs.writeFileSync(gi, '*\n');
    fs.writeFileSync(path.join(root, '.designrail/cache.json'), JSON.stringify({ v: CACHE_VERSION, files }));
  } catch { /* a read-only tree still scans */ }
}

async function inWorkers(root, jobs) {
  const n = Math.min(Math.max(1, (os.availableParallelism?.() ?? os.cpus().length) - 1), Math.ceil(jobs.length / 48), 8);
  const chunks = Array.from({ length: n }, (_, i) => jobs.filter((_, j) => j % n === i));
  const url = new URL('./worker.js', import.meta.url);
  const parts = await Promise.all(chunks.map((files) => new Promise((resolve, reject) => {
    const w = new Worker(url, { workerData: { root, files } });
    w.once('message', resolve);
    w.once('error', reject);
  })));
  return parts.flat();
}

// → { root, cfg, files: [{ path, ...analysis }], stats }
// The names the foundation is installed under: the published package, and
// a plain git or local install.
export const PACKAGE_NAMES = [PKG.name, 'designrail'];

// The foundation a project builds on: the installed package when there is
// one (node_modules/@rickycourtes/designrail), else this copy of designrail
// when the project says it depends on it. Its files are read for their tokens
// and the tokens its parts read, never audited as the project's own code.
export function findFoundation(root, cfg) {
  let declared = false;
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
    declared = PACKAGE_NAMES.some((n) => deps[n]);
  } catch { /* no package.json */ }
  for (const name of PACKAGE_NAMES) {
    const installed = path.join(root, 'node_modules', ...name.split('/'));
    if (!fs.existsSync(path.join(installed, 'kit', 'foundation.css'))) continue;
    const version = JSON.parse(fs.readFileSync(path.join(installed, 'package.json'), 'utf8')).version;
    return { dir: path.join(installed, 'kit'), version, installed: true, name };
  }
  if (declared || cfg.foundation) return { dir: OWN_KIT, version: VERSION, installed: false, name: PKG.name };
  return null;
}

function foundationFiles(f) {
  const out = [];
  const walk = (rel) => {
    for (const d of fs.readdirSync(path.join(f.dir, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${d.name}` : d.name;
      if (d.isDirectory()) walk(r);
      else if (/\.css$/.test(d.name) && d.name !== 'foundation.css') out.push({ path: `designrail:${r}`, ...analyze(r, fs.readFileSync(path.join(f.dir, r), 'utf8')) });
    }
  };
  walk('');
  return out;
}

export async function loadProject(root, { cache = true, only = null, read = null } = {}) {
  root = path.resolve(root);
  const cfg = loadConfig(root);
  const t0 = performance.now();
  const list = only ?? listFiles(root, cfg);
  const old = cache && !read ? readCache(root) : {};
  const fresh = {};
  const todo = [];
  const files = [];
  for (const rel of list) {
    if (read) { const text = read(rel); if (text != null) files.push({ path: rel, ...analyze(rel, text) }); continue; }
    let st;
    try { st = fs.statSync(path.join(root, rel)); } catch { continue; }
    if (st.size > cfg.maxFileBytes) continue;
    const key = `${st.size}:${Math.round(st.mtimeMs)}`;
    const hit = old[rel];
    if (hit && hit.k === key) { fresh[rel] = hit; files.push({ path: rel, ...hit.d }); } else todo.push({ rel, key });
  }
  let done;
  if (todo.length > 150) done = await inWorkers(root, todo);
  else done = todo.map(({ rel, key }) => ({ rel, key, d: analyze(rel, fs.readFileSync(path.join(root, rel), 'utf8')) }));
  for (const { rel, key, d } of done) { fresh[rel] = { k: key, d }; files.push({ path: rel, ...d }); }
  files.sort((a, b) => (a.path < b.path ? -1 : 1));
  if (cache && !read) writeCache(root, fresh);
  const foundation = findFoundation(root, cfg);
  if (foundation) foundation.files = foundationFiles(foundation);
  return { root, cfg, files, foundation, stats: { files: files.length, parsed: todo.length, cached: files.length - todo.length, ms: Math.round(performance.now() - t0) } };
}
