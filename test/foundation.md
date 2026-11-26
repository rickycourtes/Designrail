# A project built on the installed foundation

Each test builds a throwaway project in a fresh temporary directory: a
`package.json` with `devDependencies: { "@rickycourtes/designrail": "^0.2.0" }`,
a symlink at `node_modules/@rickycourtes/designrail` pointing at this repo
(unless the test says otherwise), and the files listed. Build the model with
`buildModel(await loadProject(dir, { cache: false }))`.

Where a test says **the theme**, write this to `tokens/semantic.css`:

```css
:root {
  --surface: #fffdf8;
  --text: #1b1a17;
  --accent: #e11d48;
  --text-on-accent: #ffffff;
  --font-ui: Inter, sans-serif;
  --brand-ink: #3b0a17;
  --brand-paper: #fff7ed;
  --brand-rule: #fcd34d;
}
```

## the foundation sits underneath and the project's own values win

With the theme and `src/app.css` containing
`.x { color: var(--fill); padding: 12px; }` and
`.btn.brand { --btn-bg: var(--brand-ink); }`:

- `model.foundation.version` equals this repo's `package.json` version
- no entry in `model.files` has a path starting with `designrail:`
- `model.resolve('--accent').value` is `#e11d48` (the project wins)
- `model.resolve('--fill').value` contains `color-mix` (from the foundation)
- `hits(model)` has no `unresolved` hits, no `contract` hits, and no hit in a
  file starting with `designrail:`
- `planFix(model).edits.get('src/app.css')` is a single edit with text
  `var(--space-12)`
- `specimens(model)` (`src/specimens.js`) contains `on foundation` followed
  by a digit

## part-restyle flags restyling a part, but not knobs or layout

With the theme and `src/app.css` containing:

```css
.card { background: red; border-radius: 0; }
.sidebar .btn { margin-top: 8px; }
.btn.brand { --btn-bg: var(--brand-ink); }
.muted { color: var(--text); }
```

`hits(model)` has exactly one `part-restyle` hit, and its `msg` matches
`.card restyles .card`.

## contract names core tokens left at the foundation default

With only `tokens/semantic.css` set to `:root { --surface: #fff; --text: #111; }`,
the `contract` hits from `hits(model)`, taking the first word of each `msg`,
are exactly `--accent`, `--font-ui` and `--text-on-accent`.

## upgrade chains renames across versions and rewrites them

Make a fake foundation package in its own temporary directory: a copy of
this repo's `kit/`, a `package.json` with name `@rickycourtes/designrail`
and version `0.4.0`, and `kit/changes.json` set to:

```json
[
  { "version": "0.2.0", "renamed": {} },
  { "version": "0.3.0", "notes": "fills", "renamed": { "--fill": "--fill-rest", ".pill": ".tag" }, "added": { "tokens": ["--fill-rest"] } },
  { "version": "0.4.0", "renamed": { "--fill-rest": "--fill-base" }, "removed": { "tokens": ["--old-thing"] } }
]
```

Point the project's `node_modules/@rickycourtes/designrail` symlink at it,
and give the project `designrail.config.json` `{ "foundation": "0.2.0" }`,
`src/app.css` with
`.x { background: var(--fill); color: var(--old-thing, red); }` then
`.pill.big { gap: 4px; }` on the next line, and `src/page.html` with
`<span class="pill accent">New</span>`.

`planUpgrade(model)` (`src/upgrade.js`) has steps for versions `0.3.0` and
`0.4.0`; its `renames` map `--fill` and `--fill-rest` to `--fill-base` and
`.pill` to `.tag`; and `stillRead` is `['--old-thing']`. After
`applyUpgrade(dir, plan)`, `src/app.css` reads `var(--fill-base)` with
`.tag.big` on the following line, and `src/page.html` is exactly
`<span class="tag accent">New</span>`.
