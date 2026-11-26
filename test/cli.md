# Designrail CLI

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

## flags

### rejects an unknown flag

`node bin/designrail.js audit fixtures/messy --no-cache --bogus` exits with
code 2 and prints an error naming the flag, instead of running the audit.

## kit

### lists every foundation part

`node bin/designrail.js kit` lists button, field, card, pill, dropdown, toast
and sheet, and each one has a matching stylesheet in `kit/parts/`.
