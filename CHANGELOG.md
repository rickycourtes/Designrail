# Changelog

Every foundation release also has an entry in `kit/changes.json`, which
`designrail upgrade` reads to move a project forward.

## 0.3.1

- README: a screenshot of the kit in the default theme and a five-token theme. No changes to the foundation.

## 0.3.0

A minor release: a config that turns a rule down now stops `check` and
`audit`, which a patch must not do.

**Rules extend, never override**
- The base design rules ship in the package and are exported as
  `@rickycourtes/designrail/rules/DESIGN.md`. `init` writes a project
  `DESIGN.md` that starts `Extends @rickycourtes/designrail/rules/DESIGN.md`
  with an empty "Project rules" section, and the `--agents` note says to read
  both.
- New `check` rule `rules-override` (error): a bullet in the project's
  `DESIGN.md` tagged with a base `{id}`. A project written by an earlier
  `init` holds a copy of the base: run `designrail init --force` or delete
  the copied bullets.
- `check` and `audit` exit 2 on a config that loosens a foundation rule: a
  `rules` level below its default, `semanticOnly: false`, an
  `allowPrimitives` entry outside the default, or
  `duplicates.minDeclarations` above 3. Raising a level stays allowed.

**False hits found on a real app**
- A quoted name read by script (`getPropertyValue('--x')`, `tok('--x')`)
  counts as a read, so the token is not `unused`.
- With a token file named for primitives, only its literals (and the
  foundation's) are primitives: a literal in the semantic file that other
  tokens compose is API, not `primitive-direct`.
- `part-restyle` lets interaction properties through: `cursor`,
  `user-select`, `touch-action`, `-webkit-tap-highlight-color`,
  `-webkit-touch-callout`, `will-change`, `overflow`,
  `overscroll-behavior` and `scroll-*`.
- `part-restyle` reads only the selector's subject: a part class inside
  `:has()` or `:not()` is a condition, so `.segment:has(> .btn.glass)` no
  longer counts as restyling `.btn`.

**Foundation: new knobs, same look**
- Tokens `--focus-ring` (`2px solid var(--focus)`) and `--focus-glow`
  (`none`) draw `:focus-visible`. Every part honours `.is-hover`,
  `.is-active` and `.is-focus`, so a specimen can pin a state.
- button: `--btn-pad-x`, `--btn-pad-y`, `--btn-font`, `--btn-lift`,
  `--btn-press`, `--btn-blur`, `--btn-text-wrap`, `--btn-align`
  (justify-content), `--btn-text-align`, `--btn-disabled`, an `aria-busy`
  ring (`--btn-busy-size`, `--btn-busy-w`, `--btn-busy-ring: none` turns it
  off), `--btn-shadow`; `.btn.small`'s hit area: `--btn-hit`, `--btn-hit-area: none` turns it
  off.
  `.btn` sets `appearance: none`, so a `<button>` keeps no browser style.
  The height is a `min-height`, and a disabled button keeps
  `pointer-events`, so `aria-disabled` still takes a click.
- field: `--input-pad-y`, `--input-pad-x`, `--input-pad-end`,
  `--input-bg-hover`, `--input-bg-focus` (on `:focus-within`),
  `--input-shadow`, `--input-font`, `--input-rim-style`, `--input-align`,
  `--input-gap`; `.field` resets a fieldset and its
  column can shrink; `.check`: `--check-gap`, `--check-pad-y`,
  `--check-fg`, `--check-font`, `--check-line`.
- card: `--card-blur`, `--card-fg`, `--card-align`, `--card-align-content`,
  `--card-type` (the whole font shorthand). pill: `--pill-pad-y`, `--pill-pad-x`,
  `--pill-radius`, `--pill-font`, `--pill-blur`, `--pill-text-shadow`,
  centred content, no browser border on a
  `button.pill`; `.count`: `--count-bg`,
  `--count-fg`, `--count-font`, `--count-pad-x`, `--count-h`,
  `--count-radius`.
- dropdown: `--menu-gap`, `--menu-rim`, `--menu-fg`, `--menu-origin`; a
  `[popover]` menu draws no browser rim. toast: `--toast-pad-y`,
  `--toast-pad-start`, `--toast-pad-end`, `--toast-rim`, `--toast-shadow`,
  `--toast-gap`, `--toast-font`, `--toast-type` (the whole font shorthand).
  sheet: `--sheet-rim`, `--sheet-rim-w`,
  `--sheet-shadow`, `--sheet-blur`, `--sheet-fg`, `--sheet-border-w` and
  `--sheet-border-style` (a real border that can be top-only),
  `--sheet-align-content`; the sheet's gap no longer waits for `[open]`; modal sizing applies to
  `dialog.sheet` only, so a docked `.sheet` is placed by its page.

## 0.2.2

No foundation changes. Five gaps found by auditing a real project:

- Exemption comments work. `/* designrail-ignore */` or `/* measured */`
  inside a value now leaves that declaration out of the hardcoded, scale and
  duplicate counts, and out of `fix`. Before, comments were blanked before
  values were read, so the marker was never seen.
- `audit` groups part families by file. Inside the `parts` folder each file
  is one part, its role taken from the file's name, and a class it defines
  stays that part's wherever else it is styled. So `.field`, `.input`,
  `input` and `textarea` in one `field.css` are one family, and
  `.pf-banner` in `profile.css` is not a toast. Class-name heuristics still
  apply outside `parts`.
- New config key `specimens` (globs): specimen pages are left out of the
  repeated-markup and part-family checks. `init` sets it when it finds the
  page `designrail specimens` writes, which now carries a
  `<meta name="generator" content="designrail specimens">` tag.
- Rule blocks whose selectors differ only by vendor pseudo-elements
  (`::-webkit-slider-thumb` and `::-moz-range-thumb`) are no longer
  duplicates or near-duplicates: they can't share one selector list.
- `fix` keeps its own rules. With `semanticOnly` on it never writes a
  primitive outside token files (`#0e1218` no longer becomes
  `var(--gray-950)`), and a length maps only to a token of the property's
  scale, read from the token's name first (`padding: 44px` no longer becomes
  `var(--control)`). The foundation's palette now counts as primitives, so
  `check` reports reading `--gray-950` directly as `primitive-direct`.
- Duplicate rule blocks have a floor, as copy-paste detectors have a minimum
  size: identical blocks count from 3 declarations (was 2 outside state
  rules), near pairs when they share 3. Two token reads in common
  (`font-weight: 600; color: var(--text)`) are a type role, not a copy.
  Configurable as `duplicates: { minDeclarations: 3 }`.

## 0.2.1

No foundation changes.

- Releases publish through npm trusted publishing (GitHub's OIDC identity)
  with provenance, so the repo stores no npm token.

## 0.2.0

The kit becomes the foundation every project builds on.

- `@rickycourtes/designrail/foundation.css` loads the default theme, the base and every part,
  in cascade layers (`designrail.tokens`, `designrail.base`,
  `designrail.parts`), so a project's own CSS always wins.
  `@rickycourtes/designrail/foundation.js` exports `dropdowns` and `toast`.
- Every part has knobs (`--btn-bg`, `--input-rim`, `--card-pad`, `--menu-bg`,
  `--pill-tone`…) for restyling it without editing it. New: `.btn.outline`.
- The default theme derives every secondary token from the core (`--surface`,
  `--text`, `--accent`), and dark mode changes only the core, so any project
  theme stays consistent.
- The tooling knows when a project builds on the foundation: its tokens
  resolve the project's `var()`s, and nothing inside it is audited. Two new
  `check` rules: `contract` and `part-restyle`.
- `upgrade` moves a project to the installed foundation version, rewriting
  renamed tokens and classes. The project's version is recorded as
  `foundation` in `designrail.config.json`.
- `add` is now `eject`: it copies a part in for the project to own, and
  records it under `ejected`.
- `var(--x, fallback)` no longer counts as unresolved.
- Published publicly on npm as `@rickycourtes/designrail` under the MIT
  license; a version tag publishes it (`.github/workflows/publish.yml`).

## 0.1.0

First release: `init`, `audit`, `scan`, `extract`, `fix`, `check`, `trace`,
`specimens`, `add`, `kit`, and a kit with tokens, base, button, field, card,
pill, dropdown, toast and sheet.
