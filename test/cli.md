# designrail CLI

## audit

### finds the planted near-identical blues

`node bin/designrail.js audit fixtures/messy --no-cache` reports a group of
near-identical colours that contains three blues from the fixture.

### finds the duplicated card styles

The same audit reports `.card`, `.panel` and `.product-tile` as identical or
near-duplicate rule blocks.

## check

### fails on the messy fixture

`node bin/designrail.js check fixtures/messy --no-cache` exits with code 1 and
reports `hardcoded` hits.

### fails a project rule that reuses a base rule id

`node bin/designrail.js check fixtures/rules/override --no-cache --json`
exits 1 with a `rules-override` error at `DESIGN.md` naming
`tokens.used`, an id from `rules/DESIGN.md`. The same command on
`fixtures/rules/clean`, whose only project rule is `app.glow`, exits 0
with no `rules-override` hit.

### refuses a config that loosens a foundation rule

`node bin/designrail.js check fixtures/loosened/one --no-cache` exits 2 and
prints one error line containing
`designrail.config.json: rules.unused "off" loosens a foundation rule`, and
`audit` on the same directory does the same. On `fixtures/loosened`, the
line names `rules.unused`, `rules.hardcoded`, `semanticOnly`, the
`--gray-` entry in `allowPrimitives` and `duplicates.minDeclarations`, but
not `rules.tracked-caps` (raised from warn to error, which is allowed).

## flags

### rejects an unknown flag

`node bin/designrail.js audit fixtures/messy --no-cache --bogus` exits with
code 2 and prints an error naming the flag, instead of running the audit.

## kit

### lists every foundation part

`node bin/designrail.js kit` lists button, field, card, pill, dropdown, toast,
sheet and tooltip, and each one has a matching stylesheet in `kit/parts/`.
