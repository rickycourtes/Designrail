// designrail <command> [dir] [flags]. Flags are checked: a guessed one exits 2.
import fs from 'node:fs';
import path from 'node:path';
import { loadProject, VERSION } from './project.js';
import { buildModel } from './model.js';
import { audit } from './audit.js';
import { extract, toCss, toDtcg } from './extract.js';
import { planFix, applyFix } from './fix.js';
import { hits, baselines, added } from './check.js';
import { traceSelector, traceToken } from './trace.js';
import { specimens } from './specimens.js';
import { PARTS, partAbout, ejectParts } from './kit.js';
import { planUpgrade, applyUpgrade } from './upgrade.js';
import { saveConfig } from './project.js';
import { init } from './init.js';
import { scopeOf, planScopeFix, applyScopeFix, VERDICTS, ADVICE } from './scope.js';
import { auditText, auditHtml, hitsText, bold, dim, green, red, yellow, cyan } from './report.js';

const HELP = `${bold('designrail')} ${VERSION}: a design system for any web project, from what it already has.

  ${bold('designrail init')} [dir] [--starter] [--agents]
                                           config + DESIGN.md; --starter wires the foundation into the app's entry (+ --agents: a pointer in CLAUDE.md/AGENTS.md)
  ${bold('designrail audit')} [dir] [--html f]       health score, value sprawl, duplicate CSS and markup, parts drawn twice
  ${bold('designrail scan')} [dir]                   what was read and how fast
  ${bold('designrail extract')} [dir] [--dry]        token files from the values the project already uses
  ${bold('designrail fix')} [dir] [--write] [--snap]  hardcoded values → the tokens that hold them, and hacks → their better way where the CSS settles it (a preview unless --write)
  ${bold('designrail check')} [dir] [--staged | --base REF] [--install-hook]
                                           the drift gate; with git, only what a change adds
  ${bold('designrail trace')} <selector | --token> [-C dir]   a value down its token chain, or a token's reach
  ${bold('designrail specimens')} [dir] [--out f]    one page with every token and part
  ${bold('designrail scope')} [dir] [--write]       which tokens are the foundation's and which are yours; --write deletes the redundant ones
  ${bold('designrail upgrade')} [dir] [--write]     move to the installed foundation: renames rewritten, changes listed
  ${bold('designrail eject')} <part…> [-C dir]       copy a foundation part in to own it (it stops getting updates)
  ${bold('designrail kit')}                          list the foundation's parts

  --json  machine output    --no-cache  reparse everything    --all  every hit, not the first few
`;

const FLAGS = {
  init: { '--agents': 0, '--force': 0, '--starter': 0 },
  audit: { '--html': 1, '--limit': 1 },
  scan: {},
  extract: { '--dry': 0, '--force': 0, '--out': 1 },
  fix: { '--write': 0, '--snap': 0, '--limit': 1 },
  check: { '--staged': 0, '--base': 1, '--install-hook': 0 },
  trace: { '-C': 1 },
  specimens: { '--out': 1 },
  eject: { '-C': 1, '--force': 0, '--dry': 0 },
  scope: { '--write': 0 },
  upgrade: { '--write': 0 },
  kit: {},
};
const COMMON = { '--json': 0, '--no-cache': 0, '--all': 0, '--help': 0, '-h': 0 };

function parse(argv) {
  const [cmd = 'help', ...rest] = argv;
  if (cmd === '--version' || cmd === '-v') return { cmd: 'version' };
  if (cmd === 'help' || cmd === '--help' || cmd === '-h') return { cmd: 'help' };
  if (cmd === 'add') fail('add is now eject: the foundation already holds every part; import @rickycourtes/designrail/foundation.css, or eject <part> to own a copy');
  if (!FLAGS[cmd]) fail(`unknown command "${cmd}"`);
  const spec = { ...COMMON, ...FLAGS[cmd] };
  const flags = {}, pos = [];
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a in spec) flags[a] = spec[a] ? rest[++i] ?? fail(`${a} needs a value`) : true;
    else if (a.startsWith('--') && cmd === 'trace') pos.push(a);
    else if (a.startsWith('-')) fail(`unknown flag ${a} for ${cmd} (designrail --help)`);
    else pos.push(a);
  }
  return { cmd, flags, pos };
}

function fail(msg) {
  process.stderr.write(`${red('error')} ${msg}\n`);
  process.exit(2);
}

const say = (s = '') => process.stdout.write(s + '\n');

export async function main(argv) {
  const { cmd, flags = {}, pos = [] } = parse(argv);
  if (cmd === 'help' || flags['--help'] || flags['-h']) return say(HELP);
  if (cmd === 'version') return say(VERSION);
  const json = flags['--json'];
  const all = flags['--all'];
  const dirArg = ['trace', 'eject'].includes(cmd) ? flags['-C'] ?? '.' : pos[0] ?? '.';
  const root = path.resolve(dirArg);
  if (!fs.existsSync(root)) fail(`no such directory ${root}`);
  const load = async () => buildModel(await loadProject(root, { cache: !flags['--no-cache'] }));

  if (cmd === 'kit') {
    if (json) return say(JSON.stringify(Object.fromEntries(Object.entries(PARTS).map(([n, f]) => [n, { files: f, about: partAbout(n) }]))));
    say(bold('Foundation parts') + dim(" · all in @rickycourtes/designrail/foundation.css; designrail eject <part> copies one to own it"));
    for (const n of Object.keys(PARTS)) say(`  ${cyan(n.padEnd(10))} ${partAbout(n)}`);
    return;
  }

  if (cmd === 'init') {
    const { findFoundation, loadConfig } = await import('./project.js');
    const before = findFoundation(root, loadConfig(root));
    if (flags['--starter'] && !before) fail('the foundation is not installed here: npm i -D @rickycourtes/designrail, then designrail init --starter');
    const done = init(root, { agents: flags['--agents'], force: flags['--force'], starter: flags['--starter'] });
    say(done.length ? `${green('wrote')} ${done.join(', ')}` : dim('nothing to do (already set up; --force rewrites)'));
    const f = findFoundation(root, loadConfig(root));
    const s = done.starter;
    if (s) {
      for (const n of s.notes) say(`${yellow('note')} ${n}`);
      if (s.manual) for (const l of s.manual) say(`  ${cyan(l)}`);
      if (s.entry && !s.manual && s.done.includes(s.entry.file)) say(`${bold('Foundation')} ${f.version} wired into ${s.entry.file}${f.installed ? '' : dim(' (declared, not installed: npm install)')}. ${dim(s.themeFile ? `Your look goes in ${s.themeFile}.` : '')}`);
      say(dim('next: npm run dev, then designrail audit'));
      return;
    }
    if (f) say(`${bold('Foundation')} ${f.version}${f.installed ? '' : dim(' (declared, not installed: npm install)')}. Load it before your own styles:\n  ${cyan("@import '@rickycourtes/designrail/foundation.css';")}  ${dim('then your token files, then your parts')}\n  ${cyan("import { start, toast } from '@rickycourtes/designrail/foundation.js';")}`);
    else say(dim('To build on the foundation: npm i -D @rickycourtes/designrail, then designrail init again.'));
    const { findEntry } = await import('./starter.js');
    const e = f && findEntry(root);
    if (e && !fs.readFileSync(path.join(root, e.file), 'utf8').includes('@rickycourtes/designrail/foundation')) say(dim(`designrail init --starter wires it into ${e.file} for you`));
    say(dim('next: designrail audit'));
    return;
  }

  if ((cmd === 'check' && !flags['--install-hook']) || cmd === 'audit') {
    const { loadConfig, loosenedError } = await import('./project.js');
    let msg;
    try { msg = loosenedError(loadConfig(root)); } catch (e) { fail(e.message); }
    if (msg) fail(msg);
  }

  const model = await load();

  if (cmd === 'scan') {
    const by = {};
    for (const f of model.files) { const e = f.path.split('.').pop(); by[e] = (by[e] ?? 0) + 1; }
    const out = { ...model.stats, foundation: model.foundation?.version ?? null, byType: by, tokenFiles: [...model.tokenFiles], tokens: [...model.defs.keys()].length, designValues: model.slots, fromTokens: model.tokenized, literals: model.occ.length };
    if (json) return say(JSON.stringify(out));
    say(`${bold(model.stats.files)} files in ${bold(model.stats.ms + 'ms')} ${dim(`(${model.stats.parsed} parsed, ${model.stats.cached} from cache)`)}`);
    say(dim('  ' + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([e, n]) => `${e} ${n}`).join(' · ')));
    say(`${out.tokens} custom properties, ${out.tokenFiles.length} token files ${dim(out.tokenFiles.join(', '))}`);
    say(model.foundation ? `foundation ${model.foundation.version}${model.cfg.foundation && model.cfg.foundation !== model.foundation.version ? yellow(` (project is on ${model.cfg.foundation}: designrail upgrade)`) : ''}${model.foundation.installed ? '' : dim(' (not installed)')}` : dim('no foundation (npm i -D @rickycourtes/designrail)'));
    say(`${out.fromTokens}/${out.designValues} design values read a token · ${out.literals} literals outside token files`);
    return;
  }

  if (cmd === 'audit') {
    const a = audit(model);
    if (flags['--html']) { fs.writeFileSync(path.resolve(flags['--html']), auditHtml(a, model)); }
    if (json) {
      const strip = (x) => JSON.parse(JSON.stringify(x, (k, v) => (v instanceof Set ? [...v] : k === 'facts' ? undefined : v)));
      return say(JSON.stringify(strip({ score: a.score, breakdown: a.breakdown, colors: { distinct: a.colors.items.length, near: a.colors.near.map((g) => g.members.map((m) => m.value)) }, scales: Object.fromEntries(Object.entries(a.scales).map(([k, s]) => [k, { values: s.items.map((i) => [i.value, i.count]), offGrid: s.offGrid.map((i) => i.value) }])), duplicates: a.blocks.groups.map((g) => g.rules.map((r) => `${r.file}:${r.line} ${r.sel}`)), near: a.blocks.near.map((n) => [`${n.a.file}:${n.a.line} ${n.a.sel}`, `${n.b.file}:${n.b.line} ${n.b.sel}`, +n.similarity.toFixed(2)]), parts: a.parts, markup: a.markup })));
    }
    say(auditText(a, model, { limit: all ? 1e9 : Number(flags['--limit'] ?? 6) }));
    if (flags['--html']) say(`\n${green('wrote')} ${flags['--html']}`);
    return;
  }

  if (cmd === 'extract') {
    if (model.tokenFiles.size && !flags['--force'] && !flags['--out']) {
      say(`${yellow('already has tokens')} in ${[...model.tokenFiles].join(', ')}.`);
      say(dim('designrail fix maps literals onto them; --out <dir> writes a fresh set elsewhere, --force overwrites.'));
      return;
    }
    const t = extract(model);
    const dir = flags['--out'] ?? path.dirname(model.cfg.tokens[0]);
    const header = (kind) => `/* designrail ${kind}: ${kind === 'primitives' ? 'raw values, named for what they ARE. Only token files and the --space-/--radius-/--font-size- steps read these.' : 'what each value is FOR. Parts and pages read these; a theme re-points them.'}\n   Extracted from ${path.basename(root)} by designrail extract. Edit freely: fix and check read whatever is here. */`;
    const files = { [path.join(dir, 'primitives.css')]: toCss(t.primitives, header('primitives')), [path.join(dir, 'semantic.css')]: toCss(t.semantic, header('semantic')), [path.join(dir, 'tokens.json')]: toDtcg(t) };
    if (json) return say(JSON.stringify({ primitives: t.primitives, semantic: t.semantic, dark: t.dark }));
    if (flags['--dry']) { for (const [f, text] of Object.entries(files)) say(`${bold(f)}\n${text}`); return; }
    for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.join(root, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(root, f), text); }
    const derived = t.semantic.filter((s) => s.note?.startsWith('derived')).length;
    say(`${green('wrote')} ${Object.keys(files).join(', ')}`);
    say(`  ${t.primitives.length} primitives, ${t.semantic.length} semantic tokens ${dim(`(${derived} derived from the contract, the rest found in the project)`)}`);
    say(dim(`  import ${path.join(dir, 'primitives.css')} then semantic.css before your styles; next: designrail fix`));
    if (!model.cfg.exists) say(dim('  no designrail.config.json yet: designrail init records where the tokens live'));
    return;
  }

  if (cmd === 'fix') {
    const plan = planFix(model, { snap: flags['--snap'] });
    const total = [...plan.edits.values()].reduce((a, l) => a + l.length, 0);
    if (json) return say(JSON.stringify({ edits: Object.fromEntries([...plan.edits].map(([f, l]) => [f, l.map(({ line, from, text, rule }) => ({ line, from, to: text, ...(rule ? { rule } : {}) }))])), missed: Object.fromEntries(Object.entries(plan.missed).map(([k, m]) => [k, Object.fromEntries(m)])) }));
    if (!plan.tokens && !plan.technique) { say(`${yellow('no tokens')} to map onto. Run ${bold('designrail extract')} first, or point "tokens" in designrail.config.json at your token files.`); return; }
    const limit = all ? Infinity : Number(flags['--limit'] ?? 12);
    for (const [f, list] of plan.edits) {
      say(bold(f) + dim(` · ${list.length}`));
      const show = (t) => t.trim().replace(/\s*\n\s*/g, ' ⏎ ') || dim('(removed)');
      for (const e of list.slice(0, limit)) say(`  ${dim(String(e.line).padStart(4))}  ${e.rule ? cyan(e.rule) + ' ' : ''}${e.from ? red(show(e.from)) + ' → ' : green('+ ')}${e.text ? green(show(e.text)) : dim('(removed)')}${e.exact ? '' : yellow('  snapped')}`);
      if (list.length > limit) say(dim(`        … ${list.length - limit} more`));
    }
    const missed = Object.entries(plan.missed).map(([k, m]) => `${k} ${m.size}`).join(', ');
    const techEdits = [...plan.edits.values()].flat().filter((e) => e.rule).length;
    const what = `${total - techEdits} values${plan.technique ? ` and ${plan.technique} hack fix${plan.technique === 1 ? '' : 'es'}` : ''}`;
    if (flags['--write']) { const n = applyFix(root, plan.edits); say(`\n${green('rewrote')} ${n} edits (${what}) in ${plan.edits.size} files`); }
    else say(`\n${bold(what)} in ${plan.edits.size} files. ${dim('designrail fix --write applies them.')}`);
    if (missed) say(dim(`No token holds: ${missed} distinct values${flags['--snap'] ? '' : ' (--snap maps ones within ' + model.cfg.snap + 'px of a step)'}. Add them to the token files, or run designrail extract --out.`));
    return;
  }

  if (cmd === 'check') {
    if (flags['--install-hook']) {
      const hook = path.join(root, '.git', 'hooks', 'pre-commit');
      if (!fs.existsSync(path.join(root, '.git'))) fail('not a git repository');
      const line = 'npx --no-install designrail check --staged || exit 1';
      const now = fs.existsSync(hook) ? fs.readFileSync(hook, 'utf8') : '#!/bin/sh\n';
      if (!now.includes('designrail check')) { fs.writeFileSync(hook, now.trimEnd() + '\n' + line + '\n'); fs.chmodSync(hook, 0o755); }
      say(`${green('installed')} .git/hooks/pre-commit: ${dim(line)}`);
      return;
    }
    let list, title;
    if (flags['--staged'] || flags['--base']) {
      const b = baselines(model, { base: flags['--base'] ?? 'HEAD', staged: flags['--staged'] });
      list = added(hits(b.then), hits(b.now));
      title = `${list.length} new hit${list.length === 1 ? '' : 's'} in ${b.changed.length} changed file${b.changed.length === 1 ? '' : 's'} (against ${flags['--base'] ?? 'HEAD'})`;
    } else {
      list = hits(model);
      title = `${list.length} hit${list.length === 1 ? '' : 's'} in the whole project`;
    }
    const errors = list.filter((h) => h.level === 'error');
    if (json) say(JSON.stringify({ errors: errors.length, warnings: list.length - errors.length, hits: list }));
    else {
      if (list.length) say(hitsText(list, { title, limit: all ? Infinity : 8 }));
      say(errors.length ? red(bold(`✗ ${errors.length} error${errors.length === 1 ? '' : 's'}`)) + dim(' · designrail fix rewrites hardcoded values that have a token') : green(bold('✓ check passed')) + (list.length ? dim(` · ${list.length} warnings`) : ''));
    }
    process.exitCode = errors.length ? 1 : 0;
    return;
  }

  if (cmd === 'trace') {
    const q = pos[0] ?? fail('trace needs a selector (.btn) or a token (--accent)');
    if (q.startsWith('--')) {
      const t = traceToken(model, q);
      if (json) return say(JSON.stringify(t));
      say(bold(q));
      for (const s of t.chain) say(`  ${s.missing ? red(s.name + ' (defined nowhere)') : s.runtime ? yellow(s.name + ' (set from JS)') : `${cyan(s.name)}: ${s.value}  ${dim(s.at)}`}`);
      if (t.builtOn.length) say(`${dim('built on it:')} ${t.builtOn.join(', ')}`);
      say(`${dim('read in')} ${t.uses.length} place${t.uses.length === 1 ? '' : 's'}${t.reach.length > 1 ? dim(` (through ${t.reach.length - 1} tokens built on it)`) : ''}`);
      for (const u of t.uses.slice(0, all ? Infinity : 20)) say(`  ${dim(`${u.file}:${u.line}`)}${u.via !== q ? dim(` via ${u.via}`) : ''}`);
      return;
    }
    const rs = traceSelector(model, q);
    if (json) return say(JSON.stringify(rs));
    if (!rs.length) say(dim(`no rule matches ${q}`));
    for (const r of rs) {
      say(`${cyan(r.sel)}${r.media ? dim(' ' + r.media) : ''}  ${dim(r.at)}`);
      for (const d of r.decls) {
        say(`  ${d.prop}: ${d.value}`);
        for (const ch of d.chains) say(`    ${ch.map((s, i) => (s.missing ? red(`${s.name} ✗`) : s.runtime ? yellow(`${s.name} (JS)`) : `${s.name}${i === ch.length - 1 ? ` = ${bold(s.value)}` : ''} ${dim(s.at)}`)).join(dim(' → '))}`);
      }
    }
    return;
  }

  if (cmd === 'specimens') {
    const out = path.resolve(root, flags['--out'] ?? '.designrail/specimens.html');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, specimens(model));
    say(`${green('wrote')} ${path.relative(process.cwd(), out)}`);
    return;
  }

  if (cmd === 'eject') {
    if (!pos.length) fail(`eject needs a part: ${Object.keys(PARTS).join(', ')}`);
    let r;
    try { r = ejectParts(model, pos, { force: flags['--force'], dry: flags['--dry'] }); } catch (e) { fail(e.message); }
    if (json) return say(JSON.stringify(r));
    for (const f of r.copied) say(`${green(flags['--dry'] ? 'would copy' : 'copied')} ${f}`);
    for (const f of r.skipped) say(`${yellow('kept')} ${f} ${dim('(exists; --force replaces)')}`);
    if (r.missing.length) say(`${green(flags['--dry'] ? 'would add' : 'added')} ${r.missing.length} tokens to ${r.tokenFile}: ${dim(r.missing.map(([n]) => n).join(' '))}`);
    say(dim(model.foundation ? 'Import the copy after @rickycourtes/designrail/foundation.css. It no longer follows foundation updates; designrail upgrade names it when the foundation\'s version moves on.' : 'Import the CSS once (and the .js where there is one).'));
    return;
  }

  if (cmd === 'scope') {
    if (!model.foundation) fail('no foundation here: npm i -D @rickycourtes/designrail, then designrail init');
    const items = scopeOf(model);
    const plan = planScopeFix(model, items);
    if (json) return say(JSON.stringify({ tokens: items, deletable: Object.fromEntries([...plan.edits].map(([f, e]) => [f, e.drop])) }));
    for (const v of VERDICTS) {
      const list = items.filter((t) => t.verdict === v);
      if (!list.length) continue;
      say(`${bold(v)} ${dim(`· ${list.length} · ${ADVICE[v]}`)}`);
      for (const t of list.slice(0, all || v !== 'custom' ? Infinity : 8)) say(`  ${cyan(t.name.padEnd(24))} ${t.value.length > 40 ? t.value.slice(0, 37) + '…' : t.value.padEnd(40)} ${dim(`${t.uses} read${t.uses === 1 ? '' : 's'}${t.kind ? ' · ' + t.kind : ''}`)}`);
      if (v === 'custom' && !all && list.length > 8) say(dim(`  … ${list.length - 8} more (--all)`));
    }
    const mine = items.filter((t) => ['theme', 'custom'].includes(t.verdict)).length;
    say(`\n${bold(items.length)} tokens: ${mine} are the project's own, ${items.length - mine} should move or go.`);
    const drop = [...plan.edits.values()].reduce((n, e) => n + e.drop.length, 0);
    if (flags['--write']) {
      say(`${green('removed')} ${applyScopeFix(model, plan)} redundant declarations`);
      for (const t of plan.skipped) say(`${yellow('kept')} ${t.name} ${dim(`${t.file}:${t.line} (not alone on its line: delete it by hand)`)}`);
    } else if (drop) say(dim(`designrail scope --write deletes the ${drop} redundant declaration${drop === 1 ? '' : 's'}.`));
    return;
  }

  if (cmd === 'upgrade') {
    const plan = planUpgrade(model);
    if (!plan) fail('no foundation here: npm i -D @rickycourtes/designrail, then designrail init');
    if (json) return say(JSON.stringify({ ...plan, edits: Object.fromEntries([...plan.edits].map(([f, e]) => [f, e.count])), added: Object.fromEntries(Object.entries(plan.added).map(([k, v]) => [k, [...v]])), removed: Object.fromEntries(Object.entries(plan.removed).map(([k, v]) => [k, [...v]])) }));
    say(`${bold('Foundation')} ${plan.from} → ${bold(plan.to)}${plan.current ? dim(' · already current') : ''}`);
    for (const s of plan.steps) say(`  ${cyan(s.version)} ${s.notes ?? ''}`);
    if (plan.renames.length) say(`${bold('Renamed')} ${plan.renames.map(([a, b]) => `${a} → ${b}`).join(', ')}`);
    for (const [f, e] of plan.edits) say(`  ${dim(f)} ${e.count} rename${e.count === 1 ? '' : 's'}`);
    const list = (label, set) => set.size && say(`${bold(label)} ${[...set].join(', ')}`);
    list('New parts', plan.added.parts); list('New tokens', plan.added.tokens); list('New classes', plan.added.classes);
    if (plan.stillRead.length) say(`${red('Removed but still read:')} ${plan.stillRead.join(', ')}`);
    if (plan.drifted.length) say(`${yellow('Ejected parts that no longer match the foundation:')} ${plan.drifted.join(', ')} ${dim('(diff them against node_modules/@rickycourtes/designrail/kit/parts)')}`);
    if (flags['--write']) { applyUpgrade(root, plan); saveConfig(root, { foundation: plan.to }); say(`${green('upgraded')} to ${plan.to}${plan.edits.size ? `, ${plan.edits.size} files rewritten` : ''}; now run designrail check`); }
    else if (!plan.current) say(dim('designrail upgrade --write applies the renames and records the version.'));
    return;
  }
}
