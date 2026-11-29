# Core readers

Check these by importing the modules from `src/` in a small script, for
example `node --input-type=module -e "import { parseColor } from './src/values.js'; …"`
run from the repo root.

## values

### colours normalise from every notation

`parseColor` from `src/values.js` returns an object whose `.hex` is:

- `#ffffff` for `#FFF`, `white` and `oklch(1 0 0)`
- `#3b82f6` for `rgb(59, 130, 246)`
- `#00000066` for `rgb(0 0 0 / 0.4)`
- `#ff0000` for `hsl(0, 100%, 50%)`

and returns `null` for `var(--x)`. `colorDistance('#3b82f6', '#3b83f6')` is
below `0.01`, and `colorDistance('#ffffff', '#fafafa')` is above `0.01`.

### literals sorts lengths by scale and skips var names and hairlines

`literals(prop, value)` from `src/values.js`:

- `literals('padding', '12px var(--space-8) 1px 1.5rem')` gives two items,
  both `cat: 'space'`, with `px` 12 and 24 (the `var()` and the 1px hairline
  are skipped; 1.5rem converts at 16px).
- `literals('border', '1px solid #e5e5e5')` has exactly one colour item, hex
  `#e5e5e5`.
- `literals('color', 'var(--text)')` is empty.
- `literals('font', '600 14px/20px Inter')` has exactly one item of kind
  `length`.
- `literals('background', 'url(#abc) no-repeat')` is empty.

## css

### handles nesting and media, with offsets that point at the value

`parseCss` from `src/css.js`, called with `{ lineComments: true }` on

```css
.a { color: red; &:hover { color: blue } }
@media (min-width: 600px) { .b .c { padding: 8px 12px; } }
```

returns rules with selectors `.a`, `.a:hover` and `.b .c` in that order. The
third rule's `media` is `@media (min-width: 600px)`, and its first
declaration has `line` 2 and `vstart`/`vend` offsets that slice the source to
exactly `8px 12px`.

### is not confused by comments, strings or !important

`parseCss` with `{ lineComments: true }` on
`/* a { b: c } */ .x { content: "a;b}"; margin: 4px !important; } // nope`
returns exactly one rule, whose declaration values are `"a;b}"` and `4px`.

## sources

### reads Vue, inline styles, JSX style objects, Tailwind and styled-components

`analyze(file, text)` from `src/sources.js`:

- For `a.vue` with `<template><p style="color: #f00">x</p></template>` and a
  `<style>.a { gap: 8px }</style>` block, the rules' `origin`s are `inline`
  and `style`.
- For `a.jsx` containing
  `<div className="p-[13px] bg-[#fafafa]" style={{ padding: 10, color: '#fff' }} />`
  followed by a line `const ok = a < b;`, the `js-object` rule has
  declarations `padding: 10px` and `color: #fff`, and the `tailwind` rule has
  `padding: 13px` and `background-color: #fafafa`. The `a < b` is not
  mistaken for markup.
- For `a.ts` with a styled-component template
  (`styled.div` with `padding: 22px;` and an interpolated
  `${(p) => p.r}px` line), the first rule's first declaration value is
  `22px`.

## model

### design values count only when they carry one

Build a model with `buildModel` from `src/model.js` over a project of one
file, `{ path: 'a.css', ...analyze('a.css', css) }` (`analyze` from
`src/sources.js`), with `cfg` from `loadConfig` on an empty temporary
directory, where `css` is:

```css
.a { margin: 0 auto; text-decoration: underline; border: 1px solid; }
.b { border-radius: 22.5%; color: var(--text); padding: 12px; }
```

`model.slots` is `3` and `model.tokenized` is `1`: `0 auto`, `underline` and
`1px solid` carry no spacing or colour and are not counted; `22.5%` and
`12px` count as hardcoded, `var(--text)` as from a token.

### offenders behind a health line are values it counts

`audit(model)` on the same project gives `breakdown.tokens.top` as one
entry: `what` `12px`, `count` 1, `at` `a.css:2`. `1px solid` is not counted,
so it is not an offender; `22.5%` counts but has no parsed literal to list. A
line at full score has an empty `top`: `breakdown.duplication.top` is `[]`.

## markup

### the same structure in two files is one fingerprint

`analyze` on `a.html` with
`<div class="card"><h3 class="t">A</h3><p>x</p><button class="btn">Go</button></div>`
and on `b.jsx` with the same structure written as JSX (`className`, `{n}` and
`{x}` as the text) gives `trees[0]` with the same `e` fingerprint in both,
and `trees[0].size` is 4.

## check

### only hits beyond the baseline count as new

`added(base, next)` from `src/check.js`, where each hit is
`{ key, rule: 'hardcoded' }`, with base keys `a, b` and next keys
`a, b, b, c`, returns hits with keys `b` and `c`, in that order: a second
use of a value that already drifted still counts as new.
