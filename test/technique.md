# Technique

The technique rules: hacks with a known better way. `fixtures/hacks` plants
one of each in `styles/app.css`, each under a comment naming it.

## check names every planted hack

`node bin/designrail.js check fixtures/hacks --no-cache --json` exits 1
(`interaction-states`, `scroll-inset`, `no-bleed`, `link-underline`,
`link-inline` and `link-cover` are `error`s; the other
technique rules are `warn`)
and its hits include, in `styles/app.css`:

- `sibling-margin` at line 9 (`.list > * + *`) and line 13
  (`.nav a:not(.icon) + .icon`)
- `margin-math` at line 13
- `cancel-margin` at line 16 (`.icon`)
- `abs-center` at line 19 (`.badge`)
- `important-override` at line 22 (`.toolbar .btn`)
- `specificity-hack` at line 25 (`.panel.panel`)
- `viewport-vh` at lines 28 (`.screen`) and 45 (`.stage`)
- `padding-ratio` at line 34 (`.video`), naming `aspect-ratio: 16 / 9`
- `float-layout` at lines 38 (`.sidebar`) and 39 (`.row::after`, a clearfix)
- `sr-only-copy` at line 42 (`.label-hidden`)
- `interaction-states` at line 49 (`.search:focus`, saying `instead:
  :focus-visible`), line 50 (`.tab:focus-visible`, an outline), line 51
  (`.chip:hover`, once saying `missing: focus-visible` and once
  `missing: active`) and line 52 (`.toggle:hover`, once saying
  `missing: active` and once `missing: disabled`), line 56 (`.pill:hover`,
  whose press repeats its hover look, saying `presses to the same look`)
  and line 57 (`.link`, whose `--link-bg-press` matches its
  `--link-bg-hover`, saying `presses to the same look`)
- `scroll-inset` at line 59 (`.tags`, a margin outside a sideways
  scroller), line 61 (`.panel > .feed`, a scroller inside `.panel`'s
  padding), line 62 (`body`, a padded page) and line 65
  (`.shell .main .strip`, a scroller two boxes inside `.shell`'s padding)
- `no-bleed` at line 67 (`.gallery`, naming `minmax(min(20rem, 100%), …)`)
  and line 68 (`.hero-band`, a `100vw` width)
- `link-underline` at line 70 (`.nav a`, `text-decoration: underline`) and
  line 71 (`a.more`, a `border-bottom` drawn as an underline)
- `link-inline` at line 73 (`.next-link a`, `display: block`), once
- `link-cover` at line 75 (`.tile a::after`, a stretched link with no `z-index`)
- `animate-out` at line 77 (`.modal[open]`, an `animation` with no leaving state), once; `.dialog[open]` with `.dialog.closing` passes
- `animate-cutoff` at line 82 (`.dialog[hidden]`, `display: none` on something that animates), once
- `animate-out` at line 84 (`.drawer[open]`; its `[hidden]` state has no transition) and `animate-cutoff` at line 89 (`.pane[hidden]`, a `visibility` no transition covers)

Every one of those messages contains `instead:`. The `.stage` hit, whose
block holds `/* designrail-ignore */` with no reason, says the ignore needs
a reason. There are 35 technique hits in all.

## the false hits stay quiet

`hits(model)` from `src/check.js` on `fixtures/falsehits` has no hit from
any rule in `TECHNIQUE` (`src/technique.js`). The fixture's last block holds
each near miss: `margin-left: auto` and `margin: 0 auto` on siblings, a
margin on a block of its own, a radius that subtracts tokens, `!important`
under `prefers-reduced-motion`, `100vh` followed by `100dvh`, a float on an
image, a negative margin that differs from the padding, a float exempted
with `/* designrail-ignore: reason */`, and interaction states that are all
present: a hover beside its focus-visible in one selector or in `:is()`, a
container's hover matched by its child's focus-visible, a hover matched by
`:has(a:focus-visible)` or `:focus-within`, a hover guarded with
`:not(:disabled, [aria-disabled='true'])` beside a `:disabled` rule, a
`:focus:not(:focus-visible)` reset, `outline: none` on a focus-visible rule,
a hover exempted with a reason, and presses that each differ from their
hover look: a `:active` rule that adds a background, a `:has(a:active)`
that adds one, and `--link-bg-press` set apart from `--link-bg-hover`. Its
scroll views have nothing around them on their scroll axis: a sideways
scroller with a block margin and inline padding of its own, the same
scroller inside a box that pads only top and bottom, an `overflow: hidden`
box with a margin (it clips, it doesn't scroll), and `body { margin: 0 }`. Its grids cap their track minimums
(`minmax(min(16rem, 100%), 1fr)`, `minmax(0, 1fr)`), and its `100vw`
widths are on a `position: fixed` box or inside `min()`. Its links stay in
their line: `text-decoration: none` with `display: inline-flex`, a
full-width `a.btn` (a part, not a text link), a dotted underline on
`abbr[title]`, and a block `a::after` (a pseudo-element, not the link).

## fix rewrites what the CSS settles, and only that

On a copy of `fixtures/hacks` in a fresh `mktemp -d` directory,
`node bin/designrail.js fix <copy> --no-cache` previews edits tagged
`sibling-margin`, `viewport-vh`, `padding-ratio`, `no-bleed` and
`link-underline` and says `6 hack fixes`.
After `fix <copy> --no-cache --write`, `styles/app.css`:

- has `gap: var(--gutter);` inside `.list`, and no `.list > * + *` rule;
- has `min-height: 100dvh` for `.screen` and `.stage`, and no `100vh`;
- has `aspect-ratio: 16 / 9;` in `.video`, with no `height: 0` and no
  `padding-top`;
- has `minmax(min(20rem, 100%), 1fr)` in `.gallery`;
- has no `.nav a` rule (it held only the underline) and no `underline`;
- still has the `.nav a:not(.icon) + .icon` margin, the `.icon` padding and
  margin, the `.badge`, `.sidebar`, `.row::after`, `.label-hidden`,
  `a.more` and `.next-link a` blocks
  exactly as before (those need markup or judgment).

`check` on the copy then has no `viewport-vh` or `padding-ratio` hit, and one
`sibling-margin` hit (line of `.nav a:not(.icon) + .icon`).

## audit scores technique and says what it doesn't check

`node bin/designrail.js audit fixtures/hacks --no-cache` shows a `technique`
line out of `10` below 10, a `tokens` line out of `30`, a `Hacks` section
listing the planted hacks, and a `Not checked:` line that names
`layout.proximity` and does not name `layout.gap` (now checked by
`sibling-margin`). `audit(model)` from `src/audit.js` returns `unchecked` as
exactly the ids tagged `{… · eye}` in `rules/DESIGN.md`, ten of them
(`motion.focus` is gone: `parts.states` is checked by `interaction-states`).
`--html <file>` writes a page containing `Not checked`, `States` and `Hacks`.

## audit lists every interactive element and its states

`audit(model)` on `fixtures/hacks` returns `states`, one entry per
interactive element (one with a hover look): exactly `.chip`, missing
`focus-visible` and `active`, `.toggle`, missing `active`, `.pill`, missing `active` because it
presses to its hover look. The text audit lists
`.pill` with `active same as hover`. On
`fixtures/falsehits`, every entry in `states` has an empty `missing`, and
none is `.field-box` (focus-within only), `.reset` (a reset) or `.row-hover`
(exempted with a reason). The text audit of `fixtures/hacks` has a `States` line
saying how many interactive elements are missing a state and lists
`.chip` with `no focus-visible` and `no active`, and the `technique` line
says how many interactive elements have every state.

## the base rules tag every technique rule

Every rule in `TECHNIQUE` appears as `check: <rule>` in exactly one tag in
`rules/DESIGN.md`, is a key of `rules` in `schema.json`, has a row in the
README's `check` rule table, and defaults to `warn` in `src/project.js`,
except `interaction-states`, `scroll-inset`, `no-bleed`, `link-underline`,
`link-inline` and `link-cover`, which default to `error`.
