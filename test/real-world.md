# Gaps found auditing a real project

Each test reads one small fixture under `fixtures/`. Build a model with
`buildModel(await loadProject(dir, { cache: false }))` from `src/model.js`
and `src/project.js`, then call the function named. Never write inside
`fixtures/`; copy to a fresh `mktemp -d` directory when a test writes.

## exemption comments

### a marked declaration is left out of every count

On `fixtures/exempt`, where `.note` has `margin-top: -3px /* measured */` and
`padding: 13px /* designrail-ignore */`, and `.y` repeats `.x` except that
its colour carries `/* designrail-ignore: brand ink */`:

- `hits(model)` from `src/check.js` has no `hardcoded` hit whose message
  mentions `-3px` or `13px`, and exactly two for `color: #333333` (the
  unmarked ones in `.note` and `.x`).
- In `audit(model)` from `src/audit.js`, `scales.space.items` holds no value
  3 or 13.
- `audit(model).blocks.groups` is empty and `hits(model)` has no
  `duplicate-block` hit: without its marked colour, `.y` is not `.x`.

## part families

### a file in the parts folder is one part, named for its file

`audit(model).parts` on `fixtures/parts` (its config sets `parts` to `ui`):

- has no `field` role: `ui/field.css` defines `.field`, `.input`, `input`,
  `textarea` and `.value-field`, and they are one part.
- has no `toast` role: `.pf-banner` lives in `ui/profile.css`, a part whose
  file name is no role, so it is not a toast.
- has a `button` role whose families include `ui/button.css` and `cta`, and
  none is named `btn`: `.checkout .btn` in `pages/app.css` restyles the
  button part, it is not another family.

## specimen pages

### a specimens page is not copied markup or another part

On `fixtures/parts`, whose config lists `specimens.html` under `specimens`,
`audit(model)` reports no `markup.exact` and no `markup.shape` repeats (the
card in `index.html` is drawn twice more in `specimens.html`), and no family
in `parts` is named `submit-button` (styled only in `specimens.html`).

### init finds the page `specimens` wrote

On a temporary copy of `fixtures/messy`, run
`node bin/designrail.js specimens <copy> --no-cache --out docs/system.html`,
then `node bin/designrail.js init <copy> --no-cache`. The written
`designrail.config.json` has `specimens` set to exactly `["docs/system.html"]`.
`schema.json` lists `specimens` as an array of strings.

## vendor-prefixed selectors

### vendor twins are not duplicates

`audit(model).blocks` on `fixtures/vendor`:

- `groups` has exactly one group, `.chip` with `.tag`; the
  `::-webkit-slider-thumb` and `::-moz-range-thumb` rules, identical but
  unmergeable into one selector list, are not a group.
- `near` is empty: the two track rules are not a near-duplicate pair.

## fix keeps its own rules

### only semantic tokens, and only of the property's scale

`planFix(model, { snap: true }).edits.get('styles/app.css')` from
`src/fix.js` on `fixtures/semantic` (`semanticOnly` on, built on the
foundation) holds exactly two edits:

- line 4, `#0e1218` to the token `--text`
- line 6, `12px` to `--space-12` (an `allowPrimitives` step)

So `.panel`'s `#0e1218` background does not become the primitive
`--ink-900`, `.deep`'s `#111114` does not become the foundation's primitive
`--gray-950`, and `.row`'s `padding: 44px` does not become `--control` (a
control height, though `styles/app.css` reads it inside a padding `calc()`).

## duplicate floor

### two shared declarations are a coincidence, not a copy

On `fixtures/duplicates`, `.btn.option strong` (`ui/button.css`) and
`.switch-text b` (`ui/switch.css`) are both `font-weight: 600; color:
var(--text)`, and `.switch-chip` copies `.chip`'s three declarations.

- `audit(model).blocks.groups` is exactly one group, `.chip` with
  `.switch-chip`, and `hits(model)` from `src/check.js` has exactly one
  `duplicate-block` hit.
- With `model.cfg.duplicates` set to `{ minDeclarations: 2 }` before calling
  `audit`, the groups are both of those pairs; with `{ minDeclarations: 4 }`
  there are none.

## false hits on a real app

### quoted reads, semantic literals and interaction properties pass

`hits(model)` from `src/check.js` on `fixtures/falsehits` (a primitives
file and a semantic file, built on the foundation) has exactly one `unused`
hit, for `--orphan`, exactly one `part-restyle` hit, for
`.segment:has(> .count) .btn` (its subject is `.btn`), and none of these:

- `unused` for `--hud-glow` or `--fade-line-top`: `src/hud.js` reads them
  as quoted names (`getPropertyValue('--hud-glow')`, `tok("--fade-line-top")`).
- `primitive-direct` for `--safe-t`: it is a literal in
  `tokens/semantic.css` that `--bar-top` composes, and with a primitives
  file only that file's literals are primitives.
- `part-restyle` for `.toolbar .btn`, whose declarations are all
  interaction properties (`cursor`, `user-select`, `touch-action`,
  `-webkit-tap-highlight-color`, `will-change`, `overflow`,
  `overscroll-behavior`, `scroll-snap-align`, `-webkit-touch-callout`).
- `part-restyle` for `.segment:has(> .btn.glass)` or `.tray:not(.card)`:
  a part class inside `:has()` or `:not()` is a condition, not the subject.
- `unresolved` anywhere.
- `contract`: `tokens/semantic.css` sets `--font-ui`, the one core token
  the fixture would otherwise leave at the foundation's default.
- any technique rule (`sibling-margin`, `cancel-margin`, `float-layout` and
  the rest): the near misses at the end of `styles/app.css` are not hacks.
