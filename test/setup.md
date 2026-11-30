<!--
Context for every test in this project. Claude reads this before each test.
This file is never run as a test itself.
-->

# About this project

designrail is a Node 20+ ES-module package with no runtime dependencies. It
has two halves: a CSS foundation in `kit/` (token contract in
`kit/tokens.css`, parts in `kit/parts/`) and a CLI that audits and rewrites
a codebase's design values.

- CLI entry point: `bin/designrail.js`; commands live in `src/cli.js`, one
  module per command in `src/` (`audit.js`, `check.js`, `fix.js`, …).
- Run a command with `node bin/designrail.js <command> [dir] [flags]`.
  Always pass `--no-cache` so no `.designrail/` cache is written.
- `fixtures/messy` is a small project with planted problems: three
  near-identical blues, `.card`/`.panel`/`.product-tile` with near-identical
  styles, three button families, card markup copied across pages, off-grid
  spacing, a Tailwind arbitrary value, a JSX style object and a
  styled-component.
- `fixtures/exempt`, `fixtures/parts`, `fixtures/vendor`,
  `fixtures/semantic`, `fixtures/duplicates` and `fixtures/falsehits` are
  each one gap found by auditing a real project: exemption comments, part
  files and specimen pages, vendor-prefixed selectors, `fix` under
  `semanticOnly`, the duplicate floor, and check's false hits.
- `fixtures/rules` (`override`, `clean`) holds project `DESIGN.md` files
  that extend the base rules; `fixtures/loosened` holds configs that
  loosen a foundation rule.
- `fixtures/foundation` holds variants that set the kit's knobs.
- `fixtures/hacks` plants one hack per technique rule, each under a comment
  naming it.
- Never change files in the repo or under `fixtures/`. When a test needs
  to write (`fix --write`, `init`, `extract`, `applyFix`, `applyUpgrade`),
  do it on a copy in a fresh directory from `mktemp -d`.
- Library modules are ES modules: check them with a short script run from
  the repo root, e.g. `node --input-type=module -e "import { x } from './src/x.js'; …"`.
