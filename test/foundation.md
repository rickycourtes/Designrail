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

## the 0.3.0 knobs restyle a part without a part-restyle hit

This test reads `fixtures/foundation` directly (its config names the
foundation, so no temporary project or symlink is needed).
`node bin/designrail.js check fixtures/foundation --no-cache --json` exits 0
with no hits at all. `ui/variants.css` sets every knob 0.3.0 added on a variant:
`--btn-pad-x`, `--btn-pad-y`, `--btn-font`, `--btn-lift`, `--btn-press`,
`--btn-blur`, `--btn-text-wrap`, `--btn-align`, `--btn-text-align`, `--btn-disabled`,
`--btn-busy-size`, `--btn-busy-w`, `--btn-busy-ring`, `--btn-shadow`, `--btn-hit`, `--btn-hit-area`, `--input-pad-y`, `--input-pad-x`,
`--input-pad-end`, `--input-bg-hover`, `--input-bg-focus`, `--input-shadow`,
`--input-font`, `--input-rim-style`, `--input-align`, `--input-gap`, `--check-gap`, `--check-pad-y`, `--check-fg`, `--check-font`, `--check-line`,
`--card-blur`, `--card-fg`, `--card-align`, `--card-align-content`, `--card-type`, `--pill-pad-y`, `--pill-pad-x`, `--pill-radius`,
`--pill-font`, `--pill-blur`, `--pill-text-shadow`, the six `--count-*` knobs, `--menu-gap`, `--menu-rim`, `--menu-fg`, `--menu-origin`, the
eight `--toast-*` knobs added (`--toast-type` among them) and the eight `--sheet-*` knobs added. Every one
of them is declared with a default in its part under `kit/parts/` and named
in that part's header comment, in the README's "The kit" section and in the
`0.3.0` entry of `kit/changes.json`.

## the kit keeps today's look by default

In `kit/`:

- `tokens.css` defines `--focus-ring: 2px solid var(--focus)` and
  `--focus-glow: none`, `src/contract.js` lists both with those `derive`
  values, and `parts/base.css` draws `:focus-visible` from them.
- `.btn` sets `appearance: none` and uses `min-height` (no `height`), its disabled rule sets
  `cursor: default` and no `pointer-events: none`, and `aria-busy='true'`
  draws a ring whose `content` is `var(--btn-busy-ring)` (default `''`).
  `justify-content` reads `--btn-align` and `text-align` reads
  `--btn-text-align`, both defaulting to `center`. `.btn.small::after`'s
  `content` is `var(--btn-hit-area)` (default `''`) and its inset is derived
  from `--btn-hit` (default `var(--control-h)`).
- `.toast` sets `font: var(--toast-type)` (default `initial`) before
  `font-size: var(--toast-font)`; `.pill` sets `border: 0`.
- `.input`'s border style is `var(--input-rim-style)` (default `solid`).
- `.menu` sets `border: 0`, `color: var(--menu-fg)` (default `inherit`) and
  `transform-origin: var(--menu-origin)` (default `top left`; `.menu.end`
  sets `--menu-origin: top right`).
- `.sheet` has no `border: 0`: its border reads `--sheet-border-w` (default
  `0`), `--sheet-border-style` (default `none`) and `--sheet-rim`. Its
  `gap` (`var(--sheet-gap)`) sits on `.sheet` itself, not only `.sheet[open]`.
- `.card` sets `font: var(--card-type)` (default `initial`).
- `.is-hover`, `.is-active` and `.is-focus` appear beside `:hover`,
  `:active` and `:focus-visible` in button, field and dropdown.
- In `parts/sheet.css` the `width`, `max-height` and the under-520px block
  select `dialog.sheet`, never a bare `.sheet`.
- `.toast:has(> .btn:last-child)` sets `--toast-pad-end` rather than a
  padding.

## redundant flags what the foundation already gives the same selector

With the theme and `src/app.css` containing:

```css
* { box-sizing: border-box; }
.muted { color: var(--text-muted); }
.actions { display: flex; gap: 0.5rem; margin-top: 24px; }
.card { border: 1px solid var(--border); }
.list .card { display: flex; }
.btn { display: block; color: red; }
```

the `redundant` hits from `hits(model)`, taking each `msg` up to ` repeats`,
are exactly `*`, `.muted`, `.actions { display }` and `.actions { gap }`:
`.card`'s border differs from the part's own transparent rim, `.list .card`
is a different selector, and `.btn` sets neither value the part does. The
`*` and `.muted` messages end `delete the rule`.
