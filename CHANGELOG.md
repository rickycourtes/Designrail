# Changelog

Every foundation release also has an entry in `kit/changes.json`, which
`designrail upgrade` reads to move a project forward.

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
