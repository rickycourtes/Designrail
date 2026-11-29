# Changelog

Every foundation release also has an entry in `kit/changes.json`, which
`designrail upgrade` reads to move a project forward.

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
