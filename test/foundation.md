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

- `tokens.css` defines `--focus-ring: none` and `--focus-glow: none`,
  `src/contract.js` lists both with those `derive` values, and
  `parts/base.css` still draws `:focus-visible` from them, so a theme can
  opt back into a ring.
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
- `.card` sets `font: var(--card-type)` (default `initial`) and
  `--inset: var(--card-pad)`. A card without a `.card-body` or `.scroll`
  child keeps its own padding and gap. `.card:has(> .card-body, > .scroll)`
  sets `padding: 0` and `gap: 0`; its `.card-head`, `.card-body`,
  `.card-foot` and `.scroll` children pad `calc(var(--card-gap) / 2)
  var(--inset)`, with `var(--inset)` on the first child's top and the last
  child's bottom, and the same as `scroll-padding`. `.card-body` sets
  `overflow: auto`.
- `base.css` defines `.scroll` with `overflow: auto` and
  `padding-inline` and `scroll-padding-inline` of `var(--inset, 0px)`,
  `overscroll-behavior-block: auto` and `overscroll-behavior-inline: none`
  (never `contain`; the same two on `.card-body` in `card.css`), and
  `.row.scroll` sets `flex-wrap: nowrap` and `overflow-y: hidden`.
- `.is-hover`, `.is-active` and `.is-focus` appear beside `:hover`,
  `:active` and `:focus-visible` in button, field and dropdown.
- In `parts/sheet.css` the `width`, `max-height` and the under-520px block
  select `dialog.sheet`, never a bare `.sheet`.
- `.toast:has(> .btn:last-child)` sets `--toast-pad-end` rather than a
  padding.

## keyboard focus is the control's pressed look, never a ring

In `kit/`:

- No file under `parts/` (`tooltip.css` aside, which this test does not
  read) sets `outline` to anything but `var(--focus-ring)` or `none`, and
  only `parts/base.css` reads `--focus-ring`.
- In `parts/button.css`, `.btn:focus-visible, .btn.is-focus` sets
  `background: var(--btn-bg-press)` and no `transform`; `.icon-btn`'s
  `:focus-visible` and `.is-focus` share the rule that sets
  `background: var(--icon-btn-bg-press)`. Neither changes `padding`.
- In `parts/dropdown.css`, `.menu-item:focus-visible` shares the rule that
  sets `background: var(--menu-item-bg-press)` with `:active`,
  `[aria-checked='true']`, `[aria-selected='true']` and `[aria-current]`.
- In `parts/field.css`, the accent-rim rule selects `.input:focus-visible`,
  `.input:focus-within` and `.input.is-focus` and draws no outline, and
  `.check > input:focus-visible` sets a `box-shadow` that reads
  `--fill-press`.
- No file under `parts/` (`tooltip.css` aside) has a selector with `:focus`
  that is not `:focus-visible` or `:focus-within`; `parts/base.css` has no
  `:focus:not(:focus-visible)` rule.
- In `parts/base.css`, `:where(a[href]) { text-decoration: none; }`
  (no specificity) drops the browser's underline from every link, a part
  drawn as a link (`.pill`, `.card`, `.menu-item`, `.btn`) included. On a
  page (playwright-core) with `foundation.css` loaded,
  `<a href="#" class="pill">Tag</a>` and `<a href="#" class="card">Card</a>`
  compute `text-decoration-line: none`.
- In `parts/base.css`, text links are selected with
  `:where(a[href]:not(.btn, .icon-btn, .menu-item, .pill, .card))` (no
  specificity). They declare `--link-pad-y: var(--space-2)`,
  `--link-pad-x: var(--space-6)`, `--link-radius: var(--radius-control)`,
  `--link-bg-hover: var(--fill)`, `--link-bg-press: var(--fill-hover)` and
  `--link-chip: ''`, and set `position: relative` and `width: fit-content` (so a flex or grid container never stretches one
  into a full-width bar). Their `::before` has
  `content: var(--link-chip)`, `position: absolute`, a negative `inset` of
  `--link-pad-y` by `--link-pad-x`, `border-radius: var(--link-radius)`, a
  `z-index` below the text and `pointer-events: none`; it never sets
  `padding` or `margin` on the link itself. `:hover`/`.is-hover` fill it with
  `--link-bg-hover`; `:active`, `.is-active`, `:focus-visible` and
  `.is-focus` fill it with `--link-bg-press`, and so does
  `[aria-current]` (not `[aria-current='false']`).
- `links()` from `kit/foundation.js` is exported and typed in
  `kit/foundation.d.ts`. On a page (playwright-core) with
  `foundation.css` loaded, `<p>Read <a href="#">this</a>.</p>`, a
  `<div class="stack"><a href="#">Next</a></div>` and a
  `<a href="#" class="btn">Go</a>`, `links(document, { warn: false })`
  returns `[]`. Adding `<a href="#" style="text-decoration: underline">u</a>`
  and `<div><a href="#" style="display: block; width: 100%">Next: Snaplet</a></div>`
  makes it return those two, `why` `underline` and `full-width`. A part
  is checked for an underline too: `<a href="#" class="pill"
  style="text-decoration: underline">t</a>` is returned with `why`
  `underline`, while a part as wide as its container (`<a href="#"
  class="btn" style="display: flex; width: 100%">Go</a>`) is not. A link
  with `display: block` and no width of its own is not one: the base
  `width: fit-content` keeps it as wide as its words.
- In `parts/base.css`, one rule sets `pointer-events: none` on every
  descendant (`:where(*)`) of a pressable element, selected with
  `:where(button, a[href], summary, [role='button'], …)`, and a later rule
  sets `pointer-events: auto` on a nested `a[href]`, `button`, `input`,
  `select`, `textarea`, `label`, `summary`, focusable `[tabindex]` and
  `[contenteditable]` inside one. Both have no specificity. On a page
  (playwright-core) with `foundation.css` loaded,
  `<button class="btn"><svg width="16" height="16"><rect width="16" height="16"/></svg><span>Save</span></button>`:
  `document.elementFromPoint` at the centre of the svg, and at the centre
  of the span, is the button. In
  `<a href="#" class="card"><img alt="" width="40" height="40" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><p>Title</p></a>`
  it is the link over the image and over the paragraph. In
  `<div role="option"><span>Row</span><button>Edit</button></div>` it is
  the option over the span and the button over the button. Text in a
  plain `.card` (a `div`) is still its own target.
- Every one of the six `--link-*` knobs is named in `parts/base.css`'s
  header comment, in the README's `### base` section and in the `0.5.0`
  entry of `kit/changes.json` (under `added.knobs.base`).

## every interactive part has its five states

In `kit/parts/` (`tooltip.css` aside):

- `.btn`, `.icon-btn`, text links, `.menu-item` and a pill that is a
  `<button>` or link each have a hover rule, a `:focus-visible` rule, an
  active rule and a disabled rule (`:disabled` or `[aria-disabled='true']`,
  and `.is-disabled`). Each disabled rule sets an opacity from a knob
  (`--btn-disabled`, `--icon-btn-disabled`, `--link-disabled`,
  `--menu-item-disabled`, `--pill-disabled`, each `0.45`) and
  `cursor: default`, never `pointer-events: none`.
- Every hover and active rule of `.icon-btn`, text links, `.menu-item`,
  `.input` and button pills is guarded with
  `:not(:disabled, [aria-disabled='true'], .is-disabled)` (text links:
  `:not([aria-disabled='true'], .is-disabled)`); `.btn` resets hover and
  active in its disabled rule instead. No focus rule is guarded.
- The pressed fill stays while on: `.btn` and `.icon-btn` on
  `[aria-pressed='true']`, `[aria-expanded='true']` and `[aria-current]`;
  `.menu-item` on `[aria-checked='true']`, `[aria-selected='true']` and
  `[aria-current]`; button pills on `[aria-pressed='true']`,
  `[aria-selected='true']` and `[aria-current]`.
- `.check:has(> input:…disabled…)` sets `opacity: var(--check-disabled)`,
  and `.input`'s disabled rule covers `:disabled`, `[aria-disabled='true']`
  and `.is-disabled`.
- Every new knob (`--link-disabled`, `--icon-btn-disabled`,
  `--menu-item-bg-hover`, `--menu-item-bg-press`, `--menu-item-disabled`,
  `--check-disabled`, `--pill-bg-hover`, `--pill-bg-press`,
  `--pill-disabled`) is declared with a default in its part, named in its
  part's header comment and in the README's "The kit" section, and listed
  under `added.knobs` in the `0.5.0` entry of `kit/changes.json`, which
  also adds the class `.is-disabled`.
- A copy of `parts/base.css`, `button.css`, `dropdown.css`, `field.css` and
  `pill.css` in a temporary project's `styles/` folder, with
  `kit/tokens.css` as its token file, gets no `interaction-states` hit from
  `check --no-cache --json`.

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

## the tooltip part is wired in and opts in to nothing by itself

In `kit/`:

- `foundation.css` imports `./parts/tooltip.css`, and `foundation.js`
  exports `tips` from `./parts/tooltip.js`.
- `parts/tooltip.css` styles only `.tip[popover]` (never a bare `.tip`, so a
  project's own `.tip` class is untouched), declares every `--tip-*` knob it
  reads with a default, and names each in its header comment and in the
  README's `### tooltip` section.
- `parts/tooltip.css` defaults `--tip-offset` to `var(--space-4)` and
  `--tip-delay` to `0ms`, fades `opacity` on `--tip-duration` and `--tip-ease`, and its
  `--tip-edge-*` knobs read `env(safe-area-inset-…)`.
- `parts/tooltip.js` sets `aria-hidden` and `popover` on the element it
  builds, reads `--tip-outset` from the control, prefers `bottom`, matches `.icon-btn[aria-label]`, `[data-tip]` and `[title]`, skips
  `data-tip="off"` and `pointerType === 'touch'`, and sets the tip's text
  with `textContent`.
- `src/kit.js` lists `tooltip` with both files, and `kit/changes.json`'s
  `0.5.0` entry adds the part `tooltip`.
