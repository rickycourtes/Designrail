# <sup><img src="assets/icon.svg" width="48" height="48" alt="" align="texttop"></sup>&nbsp; designrail

The design foundation for any web project. Every project installs it and
builds on top of it, and one update to designrail reaches all of them.

<img src="assets/screenshot.webp" alt="The same card in the default theme and in a theme that changes five tokens" width="720">

<sub>The same markup, left in the default theme, right with five tokens changed on `:root`. Built from [`demo/`](demo/) by `npm run screenshot`.</sub>

**[Live demo](https://rickycourtes.com/projects/designrail/demo)**: the foundation's parts and themes in a browser.

designrail has two halves:

- **The foundation**: a set of token names (the contract), a default theme,
  and a kit of parts (button, field, card, pill, dropdown, toast, sheet, tooltip) that
  every project imports. Each project brings only its theme (its own values for
  those token names) and the parts no other project has. Each part has knobs
  (custom properties) for restyling it without editing it, and sits in a CSS
  cascade layer, so a project's own CSS always wins.
- **The tooling**: reads a codebase's CSS, SCSS, Less, HTML, JSX/TSX, Vue,
  Svelte and Astro, then
  - finds the colours, spacing and parts the code repeats
  - turns them into a theme for the foundation
  - rewrites hardcoded values to tokens
  - keeps drift out with a git-aware check
  - moves a project to a new foundation version with `upgrade`

It needs only Node 20 and has no dependencies. It scans a 300-file app in about
100 ms, or about 10 ms from its cache.

- [Quick start](#quick-start)
- [Building on the foundation](#building-on-the-foundation)
- [Concepts](#concepts)
- [Commands](#commands)
- [The token contract](#the-token-contract)
- [The kit](#the-kit)
- [Design rules](#design-rules)
- [Configuration](#configuration)
- [What it reads](#what-it-reads)
- [CI and git hooks](#ci-and-git-hooks)
- [Coding agents](#coding-agents)
- [Library API](#library-api)
- [Performance](#performance)
- [Limits](#limits)
- [Developing designrail](#developing-designrail)

## Quick start

A new app (Vite, Create React App or Next.js) is on the foundation in two
commands. `--starter` adds it to the entry the app already has, so the next
`npm run dev` shows the foundation's look:

```bash
npm i -D @rickycourtes/designrail
npx designrail init --starter
```

An app that already has a look of its own:

```bash
npm i -D @rickycourtes/designrail   # the foundation and the tools
npx designrail init               # config (records the foundation version) + DESIGN.md
npx designrail audit              # health score and what to fix first
npx designrail extract            # your theme, from the values already in use
npx designrail fix --write        # hardcoded values → tokens
npx designrail check --install-hook   # no new drift from here on
npx designrail specimens          # a page with every token and part
```

On a project that already has token files, skip `extract`. `fix` and `check`
use the tokens that are already there, plus the foundation's.

### Installing

designrail is published publicly on npm as `@rickycourtes/designrail`, so it
installs like any other package: no `.npmrc` or token needed.

`npm i -D @rickycourtes/designrail` saves a `^0.2.0` range. While the version
is 0.x, a caret range takes patch releases (0.2.x) automatically through
`npm update`. A minor release (0.3.0) may rename things, so you move to it on
purpose and run `designrail upgrade`.

## Building on the foundation

Load the foundation first, then your theme, then your own parts:

```css
/* app.css */
@import '@rickycourtes/designrail/foundation.css';   /* default theme, base, every part (layered) */
@import './tokens/primitives.css';     /* your raw values */
@import './tokens/semantic.css';       /* the contract pointed at them: your look */
@import './ui/index.css';              /* your own parts and variants */
```

```js
import { start, toast } from '@rickycourtes/designrail/foundation.js';
// Dropdowns, tooltips, copy buttons and card links, once. It delegates, so
// parts rendered later (React, Vue, …) work too, and a second call does
// nothing (React StrictMode, hot reload). checks (dev only) warns about a
// scroll view with padding around it, anything wider than the screen, and a
// link drawn underlined or full-width.
start({ checks: import.meta.env.DEV });
```

`init --starter` writes this for you. Each piece is also exported on its own
(`dropdowns`, `tips`, `copyCode`, `cardLinks`, `scrollInsets`, `bleeds`,
`links`) for a page that wants only some of them.

How the layers work:

- **Layers**: the foundation lives in three cascade layers,
  `designrail.tokens`, `designrail.base` and `designrail.parts`. Anything a
  project writes outside a layer wins over them, whatever its specificity, so
  `:root { --accent: … }` in your theme always beats the default.
- **Themes**: setting the core tokens (`--surface`, `--text`, `--accent`,
  `--text-on-accent`, `--font-ui`) is enough to take over the look. Every other
  colour (fills, borders, muted text, hover, raised and sunken surfaces) is
  derived from those core tokens, so it follows any theme. Set any of them
  yourself to go further.
- **Variants, not edits**: restyle a part through its knobs, on a class of
  your own:

  ```css
  .btn.ink { --btn-bg: var(--text); --btn-fg: var(--surface); }
  ```

  Never `.btn { background: … }` where it is used: that freezes the part
  against foundation updates. `check` reports it as `part-restyle`. Layout
  where a part is used (margin, grid placement, width) is fine.
- **Ejecting**: when a project truly needs its own version of a part,
  `designrail eject <part>` copies it in. That part then stops following the
  foundation, and `upgrade` names it whenever the foundation's copy has moved
  on.
- **Updating**: `npm outdated` shows when a project is behind. Bump with
  `npm i -D @rickycourtes/designrail@^0.3.0` (Dependabot can open that PR in
  each repo), then run `designrail upgrade`. It
  lists what changed in each version between the one you were on and the one
  installed (from `kit/changes.json`). With `--write` it rewrites renamed tokens
  and classes across the project and records the new version in
  `designrail.config.json`. Run `designrail check` after.

## Concepts

**Primitives** are raw values, named for what they *are*: `--blue-500: #3b82f6`
or `--space-12: 12px`. Only token files read them. The exception is the
`--space-*`, `--radius-*` and `--font-size-*` steps, because a step on a scale
says all a gap needs.

**Semantic tokens** say what a value is *for*: `--surface: var(--white)` or
`--accent: var(--blue-500)`. Parts and pages read these. A theme (for example
dark mode) re-points the semantic layer and leaves every part alone.

**The contract** is the set of semantic names that `extract` produces and that
every kit part reads. A project that defines them can take any kit part as is.
See [The token contract](#the-token-contract).

**Parts** are reusable components: a button, a field, a card. The core rule is
*use the part we have; never draw it again*. `audit` finds the places a part was
drawn twice, and the foundation gives you one version to replace them with.

**The foundation** is the default theme plus the kit's parts, installed as a
package and layered underneath the project. **Knobs** are the custom properties
a part exposes (`--btn-bg`, `--card-pad`), so a project restyles it without
editing it.

**Drift** is anything that moves away from the system: a hardcoded colour, a
`var()` that resolves nowhere, a copy-pasted rule block. `check` reports it.
With git it reports only the drift a change *adds*.

## Commands

```
designrail <command> [dir] [flags]
```

`dir` defaults to the current folder. For `trace` and `eject`, which take other
arguments, pass the folder with `-C dir`.

Every command takes these flags:

| Flag | Effect |
| --- | --- |
| `--json` | One line of JSON instead of text. |
| `--no-cache` | Reparse every file; read and write no cache. |
| `--all` | Every hit or item, not the first few. |
| `--help` | Usage. |

An unknown flag exits with code 2 and an error, rather than being guessed at.

### `init [dir] [--starter] [--agents] [--force]`

Writes `designrail.config.json` and `DESIGN.md`, the project's design rules.
That `DESIGN.md` starts `Extends @rickycourtes/designrail/rules/DESIGN.md`
and holds an empty "Project rules" section: the base rules ship in the
package and the project only appends (see [Design rules](#design-rules)). If the project already has token files
(stylesheets that are mostly custom properties on `:root`), `init` finds them
and points `tokens` at them. `parts` is set to `src/ui` when there is a `src/`
folder, else `ui`. A page `designrail specimens` wrote (wherever `--out` put
it) is listed under `specimens`. When the foundation is installed (or `package.json`
depends on `designrail`), `init` records its version as `foundation` and
prints the import lines.

- `--agents` adds a short "Design system (designrail)" section to `CLAUDE.md`
  or `AGENTS.md` (whichever exists, else a new `CLAUDE.md`). See
  [Coding agents](#coding-agents).
- `--starter` adds the foundation to the app's existing entry, so it runs
  with no other step. It looks for a Next.js `app/layout.*` (or
  `src/app/layout.*`), then `src/main.*`, then `src/index.*`, and adds to it:
  - the foundation's CSS and the project's theme, imported before the file's
    first import;
  - one `start()` call, with `checks` on in dev (`import.meta.env.DEV` under
    Vite, `process.env.NODE_ENV` otherwise). In a Next.js layout, which runs
    on the server, `start()` runs from `app/designrail-start.tsx` (a
    `'use client'` component) rendered first inside `<body>`.

  With no token files yet, it also writes `src/styles/theme.css` (or
  `styles/theme.css`) and points `tokens` at it. The file sets nothing, so
  the app shows the foundation's default look; it holds the five core tokens,
  commented, to uncomment and change. An entry that already imports the
  foundation is left alone, so running it twice is safe. With no entry found,
  it prints the lines to add instead of guessing. It names any stylesheet the
  entry imports that sets the colours or font on `:root` or `body`, since
  those beat the foundation until you delete them (a template's `index.css`
  usually does). It needs the package installed first.
- `--force` rewrites files that already exist.

### `audit [dir] [--html file] [--limit n]`

A 0–100 health score in six parts:

| Part | Points | Measures |
| --- | --- | --- |
| tokens | 30 | Design declarations (colour, spacing, radius, font size, family, shadow) that read a token instead of a literal. |
| colors | 15 | Distinct colours, and how many are near-identical (closer than `colorTolerance`). |
| scale | 15 | Spacing and radius values off the `grid`, per use. |
| duplication | 15 | Rules in identical groups, plus near-duplicate pairs. |
| reuse | 15 | Parts drawn as several class families, plus markup copied across files. |
| technique | 10 | Hacks with a better way (the technique rules under `check`), per rule block. Its note also says how many interactive elements have every state. |

Each line under full score lists up to three worst offenders, most uses
first, with where the first one is: `→ #3b82f6 ×6  styles/main.css:12`.
Below the bars, a line says what the design values are made of and how
many declarations were not counted because they carry no design value.
Then **Not checked** lists the rules no tool checks (tagged `eye`, in the
base rules and the project's `DESIGN.md`): the score can't see them, so a
100 means 100 on what is measured, and those still need a look.

Then the details:

- **States**: every interactive element (one with a hover look) and which
  of its five states it has: hover, focus-visible, active (pressed, or kept
  while current or on) and, for one that can be disabled, disabled. The
  ones missing a state are listed with what they lack; these are the
  elements `interaction-states` holds to the rule.
- **Colours**: groups of near-identical colours (for example `#3b82f6`, `#3b83f6`
  and `#3a82f7`), each of which could be one token.
- **Scales**: every spacing, radius and font-size value with its count, and
  the spacing and radius values that sit off the grid, with file:line.
- **Families, weights, shadows, durations, z-index**: every distinct value.
- **Duplicate rule blocks**: selectors whose declarations are identical (`.card
  ≡ .panel`), and pairs that share most of them (60%+), with what differs.
  Like a copy-paste detector's minimum size, a block counts only at
  `duplicates.minDeclarations` (3) declarations, and a near pair only when it
  shares that many: two rules that both read `font-weight: 600; color:
  var(--text)` are a type role, and merging them would couple unrelated parts.
  Near-identical colours count as equal here. Show/hide state rules
  (`display`, `opacity`, `pointer-events`…) are left out, and so are rules
  whose selectors differ only by vendor pseudo-elements
  (`::-webkit-slider-thumb` and `::-moz-range-thumb`): they can't share one
  selector list, since a browser drops the whole list over a pseudo-element
  it doesn't know.
- **Parts drawn more than one way**: parts grouped by role (button, field,
  card, pill, dialog, toast, dropdown) and by family.
  - Inside the `parts` folder, each file is one part, so one family, whatever
    its classes are called: `.field`, `.input`, `input` and `textarea` in
    `ui/field.css` are the field part. The role comes from the file's name
    (`field.css`, `value-field.css`). A file whose name is no role
    (`profile.css`) is a part of its own, so its `.pf-banner` is not a toast.
  - A class a part file defines stays that part's wherever else it is styled:
    `.checkout .btn` restyles the button part, it is not another family.
  - Elsewhere, class names say the role and family. For example,
    `.btn`/`.btn-secondary` are one family while `.submit-button` and `.cta`
    are others, so the report suggests one part with variants.
- **Hacks**: each technique hit, with what to do instead.
- **Repeated markup**: the same element structure (tags and classes) copied
  in more than one place, and the same structure repeated with different
  classes. Sibling repeats in a list are left out (render those from data).

Pages listed under `specimens` in the config show parts side by side on
purpose, so they're left out of the part-family and repeated-markup checks.

`--html file` writes a self-contained report page to share. `--limit n` sets
how many items each section shows (default 6).

### `scan [dir]`

What was read and how fast: file count by type, how many came from cache,
the token files found, how many design values read a token, and how many
literals sit outside token files.

### `extract [dir] [--dry] [--force] [--out dir]`

Builds a token system from the values the project already uses. It writes
three files to the folder of the first `tokens` entry (`tokens/` by default):

- `primitives.css`
  - **Colours**: near-identical ones merge (the most used one is kept), then
    each is named by hue family and lightness step: `--gray-200`, `--blue-500`,
    `--red-100`, `--white`, `--black-a20` for a colour with alpha. A pale tint
    is named for its hue, never as a grey.
  - **Spacing and radius**: values within `snap` px merge onto the grid
    (`--space-12` merges 11px and 13px). An off-grid value used only once is
    left as a value to snap, not made a step. `--radius-full` covers anything
    at 500px and up.
  - **Font sizes, families, weights, shadows, durations**: named for their
    value (`--font-size-15`, `--font-inter`, `--weight-600`, `--shadow-1`,
    `--duration-150`).
  - Every token carries a comment with its use count and what it merged.
- `semantic.css`: the [contract](#the-token-contract), inferred from where
  each value is used:
  - `--surface` is the `body`/`html` background, else the most used neutral
    background.
  - `--text` is the `body` text colour, else the most used one that reads
    on the page.
  - `--text-on-accent` is what the project sets on accent backgrounds.
  - `--accent` is the most used colour that is not grey, red or green;
    `--danger`, `--success` and `--warning` are the most used red, green and
    amber.
  - `--radius-control` and `--radius-card` are the most used radius on
    button/field and card/dialog rules.
  - `--font-size-body` is the `body` size; `--font-display` is the family
    the headings use.
  - What the project never says is derived from the contract and marked
    `/* derived */`.
- `tokens.json`: the same tokens as W3C Design Tokens (DTCG) JSON, for Figma
  plugins and Style Dictionary. Semantic tokens are written as references
  (`{primitive.blue-500}`).

If the project already has token files, `extract` stops and says so.
`--out dir` writes a fresh set elsewhere, and `--force` overwrites. `--dry`
prints the files instead of writing them.

Import `primitives.css`, then `semantic.css`, before your own styles. The
files are yours: edit names and values freely. `fix` and `check` read
whatever is there.

### `fix [dir] [--write] [--snap] [--limit n]`

Rewrites hardcoded values as the tokens that hold them, and hacks as their
better way where the CSS alone settles it. It shows a diff (`file`, line,
`old → new`) unless you pass `--write`.

The hack fixes, each applied whole or not at all:

- `viewport-vh`: `100vh` becomes `100dvh`.
- `padding-ratio`: `height: 0` and the percentage padding become
  `aspect-ratio` (`56.25%` is `16 / 9`).
- `sibling-margin`: `P > * + * { margin-top: x }` (or `P > x + x`,
  `P > *:not(:first-child)`) goes and `P` gets `gap: x`, when `P` is a flex
  or grid container in the same file and context, the margin runs along its
  main axis, and it has no gap yet. Any other sibling margin needs markup, so
  `check` only names the fix.

- **Colours** match within `colorTolerance`. When several tokens match, the
  pick goes:
  1. an exact match before a near one
  2. a semantic token whose job matches the property (a `background` gets
     `--surface`, a `color` gets `--text`, a `border` gets `--border`)
  3. a semantic token with no particular job (`--accent`)
  4. a primitive

  A semantic token whose job is a different property is never used, so
  `#1a1a1a` as a background never becomes `--text`.
- **Spacing, radius, font size**: an exact pixel match within the same scale
  (rem converts at 16px; em is skipped). A token's scale comes from its name
  when the name says it (`--space-*`, `--gap`, `--radius-*`; `--control`,
  `--icon-*` and `--*-h` are sizes, which `fix` never writes), else from the
  properties that read it. So `padding: 44px` never becomes `--control`. With `--snap`, anything within
  `snap` px of a step also matches, and the diff marks it `snapped`. A
  negative margin becomes `calc(var(--space-8) * -1)`.
- **Families, shadows, durations**: an exact match.
- **Primitives**: every value lands outside token files, so with
  `semanticOnly` on, `fix` never writes a primitive (the foundation's palette,
  such as `--gray-950`, included), only semantic tokens and the
  `allowPrimitives` steps. A colour only a primitive holds is listed as
  having no token.
- **Where it writes**: CSS/SCSS/Less, `<style>` blocks, `style=""`
  attributes, styled-components and `css`` ` templates, JSX style objects (a
  number like `padding: 12` becomes `padding: 'var(--space-12)'`), and
  Tailwind arbitrary values (`p-[12px]` becomes `p-[var(--space-12)]`).

At the end it lists, by kind, the values no token holds. Add those to your
token files, or regenerate with `extract --out`.

### `check [dir] [--staged | --base REF] [--install-hook]`

The drift gate. It exits 1 if any rule set to `error` has a hit.

| Rule | Hit | Default |
| --- | --- | --- |
| `hardcoded` | A colour, spacing, radius, font size, family or shadow typed by hand outside token files. Shows the token that holds it, if one does. | error |
| `unresolved` | A `var(--x)` with `--x` defined nowhere and not set from JS. | error |
| `primitive-direct` | A primitive read outside token files when a semantic layer exists (except `allowPrimitives` and contract names). The foundation's palette (`--gray-950`, `--blue-500`…) counts as primitives. When a token file's name says `primitive`, only that file's literals (and the foundation's) are primitives: a literal in the semantic file that other tokens compose is API. | warn |
| `duplicate-block` | A rule block identical to another one, at `duplicates.minDeclarations` (3) declarations or more. | error |
| `unused` | A token nobody reads (contract names are exempt: they are the parts' API). | warn |
| `tracked-caps` | `text-transform: uppercase` with letter-spacing. | warn |
| `contract` | With the foundation installed: a core token (`--surface`, `--text`, `--accent`, `--text-on-accent`, `--font-ui`) the project never sets, so it shows the foundation's default. | warn |
| `part-restyle` | With the foundation installed: a rule that restyles a foundation part where it is used (`.card { background: … }`) instead of setting its knobs on a variant. Layout properties (margin, grid placement, width, position, display…) and interaction properties (`cursor`, `user-select`, `touch-action`, `-webkit-tap-highlight-color`, `-webkit-touch-callout`, `will-change`, `overflow`, `overscroll-behavior`, `scroll-*`) are allowed. Ejected parts are exempt. | warn |
| `redundant` | With the foundation installed: a declaration that sets what the foundation already gives the same selector, in the same `@media`, once `var()`s resolve (the part's own knobs first, then the project's `:root`) and `rem` folds to px (`* { box-sizing: border-box }`, `.actions { gap: 0.5rem }`). A whole rule that repeats it is named once. A selector list counts only where every selector matches; a different selector (`.x .card`) is never compared. | warn |
| `token-scope` | With the foundation installed: a project token that belongs to the foundation or is named like it. **redundant**: the foundation defines the name with the same value (delete yours). **shadows**: the same step name with another value, so every part that reads the step changes (use a role token instead). **misnamed**: a `--space-N`, `--radius-N` or `--font-size-N` whose value is not N px. **gap**: a scale step the foundation lacks (add it to the foundation, or name the value as a role: `--nav-gap: 20px`). `designrail scope` lists every token with its verdict. | error |
| `rules-override` | A bullet in the project's `DESIGN.md` tagged with an `{id}` from the base rules (`@rickycourtes/designrail/rules/DESIGN.md`). A project rule adds to the base under its own id; it never restates or overrides one. | error |
| `sibling-margin` | A margin that spaces siblings: set through `+`, `~`, `:not(:first-child)`, `:not(:last-child)` or `:nth-child(n+2)`. `0` and `auto` are left alone. Instead: a gap on the parent, and a wrapper per group where the spacing differs. | warn |
| `cancel-margin` | Padding cancelled by the same negative margin on a side, to grow a hit area. Instead: a `::before` with a negative inset, or a 44px target. | warn |
| `margin-math` | A margin computed by subtracting one token from another (`calc(var(--a) - var(--b))`), undoing some other rule. Instead: fix that rule. | warn |
| `abs-center` | `position: absolute` or `fixed`, `50%` and `translate(-50%)`. Instead: `display: grid; place-items: center`. | warn |
| `important-override` | `!important` on a foundation part (not under `prefers-reduced-motion`). Instead: a variant that sets its knobs. | warn |
| `specificity-hack` | A class repeated in one compound (`.x.x`) or an id inside `:not()`/`:is()`, only to win. Instead: `@layer` or a variant. | warn |
| `viewport-vh` | `100vh` in a height, unless `100dvh` follows it as the real value. `fix` writes `100dvh`. | warn |
| `padding-ratio` | `height: 0` with a percentage `padding-top`/`-bottom`. `fix` writes `aspect-ratio`. | warn |
| `float-layout` | `float` on anything but an image or other media, and the clearfix (`clear: both` with `content`). Instead: flex or grid. | warn |
| `sr-only-copy` | The visually-hidden recipe (absolute, 1px, `overflow: hidden`, `clip`) written out again. Instead: the foundation's `.sr-only`. | warn |
| `scroll-inset` | Space outside a scroll view (`overflow: auto` or `scroll` on an axis), which cuts its content short of where it is seen: a margin on the scroller along its scroll axis, a scroller selected inside a box the same file pads on that axis, any box its selector names (`.card .tags`, `.panel > .list`, `.shell .main .strip`), and padding on `html`, `body` or `:root` (or a margin on `body`): the page is the outermost scroll view. Instead: the scroll view reaches its container's edges and pads its content itself (`.scroll`, `--inset`); the box around it splits into sections that each pad, half the gap where two meet. | error |
| `no-bleed` | Something that pushes a box, and so the page, wider than the screen: a responsive grid track whose minimum isn't capped by its container (`repeat(auto-fill, minmax(16rem, 1fr))`; `fix` writes `minmax(min(16rem, 100%), 1fr)`), and a `width` or `min-width` of `100vw` in flow (it adds the scrollbar; `position: fixed`/`absolute`, a `dialog` and `min(100vw, …)` pass). Instead: cap the size, or hold the wide content in a scroll view. | error |
| `link-underline` | An underline: `text-decoration` or `text-decoration-line` with `underline` on any selector (`abbr`, `ins`, `u` and the spelling and grammar error marks pass), and a `border-bottom` on a link. A link is never underlined, and anything else underlined reads as one. `fix` drops the declaration. | error |
| `link-inline` | A text link (a selector whose subject is `a`, `:link` or `:any-link`, and no part like `.btn`, `.menu-item` or `.card`) made a full-width bar: `display: block`, `flex`, `grid`, `table`, `list-item` or `flow-root`, or a `width`/`min-width` of `100%` or `stretch`. Instead: leave it inline, as wide as its words; a row to tap is a part. | error |
| `link-cover` | A link stretched over its box: an `a` `::before` or `::after` that is `position: absolute` with `inset: 0` (or all four sides `0`) and no `z-index`. Painted in tree order, it sits under a later sibling that is a stacking context (a `.card-body` or `.scroll` fade mask, a `transform`, an `opacity`), which takes the press and leaves the text selectable. Instead: `z-index: 1` on the cover, and `z-index: 2` on what must stay pressable above it. | error |
| `animate-out` | An entrance with no exit: a finite `animation` (not an `infinite` spinner, a scroll timeline or reduced motion) on a modal, menu, toast or any element, where nothing in the file animates that element out (a rule on `.leaving`, `.closing`, `[data-state='closed']` or `[hidden]` or `:not([open])` with a `transition` or `animation`; a closed state that only sets `opacity: 0` doesn't count). A modal that fades in and is cut away on the same frame breaks the rule. Instead: the reverse movement on the same duration and easing tokens, removed once it has finished. | warn |
| `animate-cutoff` | The closed state of something that animates (`[hidden]`, `.closing`, `:not([open])`… on an element that has an entrance in the file) hidden on the same frame so the exit never plays: `display: none`, or `visibility: hidden` that no transition covers (the opacity fades, but visibility flips first). A closed state with no transition or animation at all is `animate-out`. Instead: `opacity: 0` and `visibility: hidden`, with `visibility` transitioned after the exit's duration. | warn |
| `interaction-states` | A state missing or drawn wrong: a bare `:focus` selector (instead: `:focus-visible`; `:focus:not(:focus-visible)` resets pass), `outline` as the focus look on a `:focus-visible` rule (instead: the active fill; `none` and `var(--focus-ring)` pass), a `:hover` whose element has no `:focus-visible` (or `:focus-within`, or `:has(:focus-visible)`) rule in the same file, a `:hover` whose element has no pressed state (`:active`, `:has(:active)`, or one that stays on: `[aria-current]`, `[aria-pressed='true']`, `[aria-expanded='true']`, `[aria-selected='true']`, `[aria-checked='true']`, `:checked`), and a `:hover` or `:active` that still lights a disabled control (the file styles it `:disabled`, or it is a native `button`, `input`, `select` or `textarea`; instead: `:not(:disabled, [aria-disabled='true'])`). | error |

`check` and `audit` refuse a config that loosens a foundation rule: they
exit 2 with one line such as
`designrail.config.json: rules.unused "off" loosens a foundation rule`. See
[Configuration](#configuration).

With the foundation installed, its tokens count as defined (a project's
`var(--fill)` resolves), its parts' reads count as reads, and nothing inside
it is ever reported. `var(--x, fallback)` never counts as unresolved.

- **No flag**: every hit in the project.
- **`--staged`**: compares the git index with `HEAD` and reports only the hits
  the staged change adds. This is what the pre-commit hook runs.
- **`--base REF`**: compares the working tree (untracked files included)
  with `REF`. Use it in CI against the target branch.

Hits are counted per key, so one more use of a value that already drifted
still counts as new. Unchanged files are shared between both sides, so
diff mode costs little more than a plain check. `--install-hook` appends
`npx --no-install designrail check --staged || exit 1` to
`.git/hooks/pre-commit`.

### `trace <selector | --token> [-C dir]`

- **`trace .btn.primary`**: every rule whose selector ends with that query
  (`:hover` and other states included), and each `var()` followed down its
  chain with file:line at each step:

  ```
  .btn.primary  src/ui/button.css:86
    --btn-bg: var(--accent)
      --accent src/tokens/semantic.css:130 → --marigold-400 = #ffb23e src/tokens/primitives.css:39
  ```

- **`trace --accent`**: what the token is built on (down to the literal), the
  tokens built on it, and every place it is read, directly or through them.
  Use it before changing a token, to see everything the change reaches.

### `specimens [dir] [--out file]`

Writes one static page (default `.designrail/specimens.html`) showing:

- **Tokens**: semantic and primitive colours as swatches, spacing as bars,
  radii, type sizes, families and shadows.
- **Parts**: every foundation part, rendered in the project's own tokens on top
  of the foundation's (layered, as in the app). Parts are marked
  *foundation*, *ejected* (the project's own copy) or, with no foundation
  installed, *kit*.

If you write it into the project (`--out ui.html`), list it under `specimens`
in the config (`init` does this for a page it finds) so `audit` doesn't count
its parts as copies.

A light/dark toggle appears when the token files define a dark theme. With
no token files of its own, the project is shown in the foundation's default
theme.

### `scope [dir] [--write]`

Which of the project's tokens are the foundation's and which are its own, one
verdict per token, decided the same way every time:

| Verdict | Meaning | What to do |
| --- | --- | --- |
| `redundant` | The foundation already defines the name with this value. | Delete it (`--write` does). |
| `shadows` | The foundation's step name with another value: every part that reads the step changes too. | Use a role token (`--card-gap`) or the foundation's step. |
| `misnamed` | `--space-N`, `--radius-N` or `--font-size-N` whose value is not N px. | Rename it or fix the value. |
| `gap` | A scale step in the foundation's namespace that the foundation lacks. | Add it to the foundation, or name it as a role (`--nav-gap: 20px`). |
| `theme` | A foundation role (`--surface`, `--accent`, …) set to the project's look. | Yours. |
| `custom` | The project's own palette, role or knob. | Yours. |

The decision for a new token is the same three questions in order: does the
foundation define the name (it is theirs; set it in the theme, never copy it);
is the name a scale step with exactly that many px (it belongs in the
foundation: add it there); else it is the project's, named for what it is for
and never in a scale's namespace. `check` runs them as the `token-scope` rule.
`--write` deletes the `redundant` declarations that sit alone on their line and
names the others.

### `upgrade [dir] [--write]`

Moves the project from the foundation version it is on (`foundation` in
`designrail.config.json`, written by `init`) to the one installed in
`node_modules/@rickycourtes/designrail`. It prints:

- each version in between, with its notes
- **Renamed** tokens and classes: chained across versions, so `--a → --b`
  then `--b → --c` becomes `--a → --c`. `--write` rewrites them across the
  project: `var()`s, selectors, and `class`/`className` values.
- **New** parts, tokens and classes.
- **Removed but still read**: tokens the foundation dropped that the project
  still uses. Fix these by hand.
- **Ejected parts that no longer match** the foundation's copy, to diff by
  hand.

`--write` also records the new version. Run `designrail check` afterwards.
Every foundation release adds an entry to `kit/changes.json`:

```json
{ "version": "0.3.0", "notes": "…", "renamed": { "--fill": "--fill-rest" },
  "added": { "tokens": [], "parts": [], "classes": [] }, "removed": { "tokens": [], "parts": [] } }
```

### `eject <part…> [-C dir] [--force] [--dry]`

Copies a foundation part (from the installed version) into the project's
`parts` folder, for the project to own. The part is recorded under `ejected`
in the config. From then on it no longer follows foundation updates, and
`part-restyle` stops checking it. Import the copy after
`@rickycourtes/designrail/foundation.css`; it stays in the `designrail.parts` layer, so it
replaces the foundation's version and your own CSS still wins over it.

An existing file is kept unless you pass `--force`. `--dry` shows what would
happen without writing anything.

Without a foundation installed, `eject` works as a plain copy: every token
the part reads that the project lacks is added to its semantic token file.
Each one is derived from tokens the project already has where the contract
allows (`--fill` is a mix of `--text`), along with anything those derivations
need. (`add` was the old name for this command.)

### `kit`

Lists the foundation's parts and what each is for.

## The token contract

The semantic names `extract` writes and every kit part reads. A project that
defines them can adopt any part. The *Derived as* column is the default when
the project has no value of its own.

| Token | Group | For | Derived as |
| --- | --- | --- | --- |
| `--surface` | colour | The page and the plainest box. | from the project |
| `--surface-raised` | colour | A card, menu or sheet over the page. | `var(--surface)` |
| `--surface-sunken` | colour | A well: code, a tray, an inset field. | `color-mix(in oklab, var(--surface), var(--text) 4%)` |
| `--surface-scrim` | colour | Dims the page behind a dialog. | `color-mix(in srgb, #000 45%, transparent)` |
| `--fill` | colour | A control at rest: one shade off what it sits on. | `color-mix(in srgb, var(--text) 6%, transparent)` |
| `--fill-hover` | colour | The next shade, under the pointer. | `color-mix(in srgb, var(--text) 12%, transparent)` |
| `--fill-press` | colour | Pressed or selected. | `color-mix(in srgb, var(--text) 18%, transparent)` |
| `--text` | colour | Body text. | from the project |
| `--text-muted` | colour | Secondary text: hints, meta. | `color-mix(in oklab, var(--text) 70%, var(--surface))` |
| `--text-faint` | colour | Placeholders and disabled. | `color-mix(in oklab, var(--text) 45%, var(--surface))` |
| `--text-on-accent` | colour | Text on an accent fill. | from the project |
| `--code-bg` | colour | A code block's well. | `var(--surface-sunken)` |
| `--code-cmd` | colour | A command or keyword in code. | `#2563eb` |
| `--code-arg` | colour | A value or argument in code. | `#15803d` |
| `--border` | colour | A quiet rim or divider. | `color-mix(in oklab, var(--text) 13%, var(--surface))` |
| `--border-strong` | colour | A field rim, a rim that must read. | `color-mix(in oklab, var(--text) 25%, var(--surface))` |
| `--accent` | colour | The one accent: go, selected, primary. | from the project |
| `--accent-hover` | colour | The accent under the pointer. | `color-mix(in oklab, var(--accent), var(--text) 14%)` |
| `--danger` | colour | Something went wrong or will be lost. | `#dc2626` |
| `--success` | colour | Something worked. | `#16a34a` |
| `--warning` | colour | Careful. | `#d97706` |
| `--focus` | colour | The colour of an opt-in focus ring. | `var(--accent)` |
| `--focus-ring` | colour | An opt-in focus outline (`none` by default: focus shows the control's pressed look). | `none` |
| `--focus-glow` | colour | A focus glow, as a box-shadow. | `none` |
| `--font-ui` | type | Every label and paragraph. | `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` |
| `--font-display` | type | Headings. | `var(--font-ui)` |
| `--font-mono` | type | Code. | `ui-monospace, 'SF Mono', Menlo, Consolas, monospace` |
| `--font-size-small` | type | Hints, captions, pills. | `13px` |
| `--font-size-body` | type | Body and controls. | `15px` |
| `--font-size-title` | type | A card or sheet title. | `20px` |
| `--font-size-heading` | type | A page or section heading. | `32px` |
| `--font-size-display` | type | A hero line, bigger than a heading. | `48px` |
| `--font-size-prose` | type | Reading text: an article or a story. | `16px` |
| `--weight-strong` | type | Labels on buttons, titles. | `600` |
| `--radius-control` | shape | Buttons and fields. | `8px` |
| `--radius-card` | shape | Cards, menus, sheets. Inner radius = this − padding. | `12px` |
| `--radius-full` | shape | Pills and round buttons. | `999px` |
| `--radius-icon` | shape | An app icon's squircle. | `22.5%` |
| `--control-h` | shape | Every control's height; 44px is a whole fingertip. | `44px` |
| `--shadow-raised` | shape | A card off the page. | `0 1px 2px rgb(0 0 0 / 0.08), 0 2px 8px rgb(0 0 0 / 0.06)` |
| `--shadow-overlay` | shape | A menu, toast or dialog over everything. | `0 8px 32px rgb(0 0 0 / 0.18)` |
| `--duration-fast` | motion | Hover and press. | `120ms` |
| `--duration-base` | motion | Open and close. | `220ms` |
| `--ease-out` | motion | Things arriving. | `cubic-bezier(0.2, 0, 0, 1)` |

Parts also read the spacing steps `--space-4`, `-6`, `-8`, `-12`, `-16` and
`-24` directly. `extract` always emits them.

`kit/tokens.css` is the foundation's default theme. It sets the core tokens
and derives everything else from them, exactly as in the table, except
`--surface-raised`, which steps lighter by how dark `--surface` is
(`oklab(from var(--surface) …)`, which keeps a tinted surface's hue): nothing
on a white page, a visible step on a dark one. Dark mode (`:root[data-theme='dark']`, or `prefers-color-scheme:
dark` unless `data-theme='light'`) changes only the core tokens and shadows,
so a project that sets its own core keeps its own look in both.

## The kit

The foundation's parts: plain CSS, plus a little vanilla JS where behaviour
needs it, with no framework. Each part reads only the contract and the
spacing steps, so it takes on the project's look. All of them come in with
`@rickycourtes/designrail/foundation.css`; one at a time works too:

```css
@layer designrail.tokens, designrail.base, designrail.parts;
@import '@rickycourtes/designrail/tokens.css';
@import '@rickycourtes/designrail/parts/base.css';
@import '@rickycourtes/designrail/parts/button.css';
```

Each part's **knobs** are listed below. Set them on a variant class of your
own; the part reads them, so you never edit it.

### base

The page (`body` background, text, font), heading resets, and layout helpers:

- `.stack`: a column with one gap (`--gap`, default `--space-12`)
- `.row`: a wrapping line (default `--space-8`)
- `.tight` / `.loose` change the gap; `.muted` and `.small` adjust text
- `.sr-only` hides text from sight and keeps it for screen readers
- `.page` is the outermost section, for the element that holds a whole
  page: a grid whose side columns are the inset (`--inset`, `--space-24`),
  never a padding, around a content column (`--page-width`, `56rem`). It
  pads no side, so its first and last children carry the space above and
  below. A `.scroll` child spans the full width and pads its content back
  into line with the column; a child that holds a scroll view deeper down
  is `.bleed` (a subgrid spanning the width), so that scroll view can still
  reach the screen's edges
- Scroll fades: `.scroll` and `.card-body` fade each end they can still
  scroll toward, over that end's own inset (`--scroll-fade-start`,
  `--scroll-fade-end`, both `--scroll-fade`, which is `--inset`). At rest
  the start has no fade, so content starts aligned; the end fade holds over
  the end inset until the last item arrives. `.row.scroll` fades sideways,
  the others downward; a view that fits shows none. `--scroll-fade: 0px`
  turns them off. Needs scroll-driven animations; elsewhere there's no fade
- `.scroll` is a scroll view that reaches its container's edges and insets
  its content with `--inset` (inherited: a card sets it to `--card-pad`,
  `0` elsewhere), as padding and as `scroll-padding`. `.row.scroll` scrolls
  sideways instead of wrapping. Nothing pads around a scroll view
  (`{layout.scroll-inset}`): `body` never pads, its sections do
- five states on every interactive part (`{parts.states}`, checked by
  `interaction-states`):
  - **default**, the resting look;
  - **hover** (`:hover`);
  - **focus-visible**, keyboard only (`:focus-visible`; the kit has no bare
    `:focus` rule), drawn as the control's active look, never a ring
    hugging it: a button its press fill inside its padding, a menu item and
    a button pill their press fill, a field its accent rim, a `.check` box a
    pressed halo, and a text link its chip (below);
  - **active**, the pressed look on `:active`, which stays while the
    element is current or on: `[aria-current]`, `[aria-pressed='true']`,
    `[aria-expanded='true']` (a button whose menu is open),
    `[aria-selected='true']`, `[aria-checked='true']`, where they apply;
  - **disabled** (`:disabled`, `[aria-disabled='true']`): dimmed, with no
    hover or active change. An aria-disabled control stays focusable, so it
    keeps its focus look.

  `--focus-ring` (an outline) and `--focus-glow` (a box-shadow) are opt-in
  theme tokens, both `none` by default
- a chip on every text link (an `a[href]` that is no `.btn`, `.icon-btn`,
  `.menu-item`, `.pill` or `.card`) on hover, press and keyboard focus: a
  fill drawn by `::before` outside the text, padded wider than tall and
  slightly rounded, so the text never moves. The link is `position:
  relative` for it; a link stretched over a card sets `--link-chip: none`
  and `position: static`. `aria-current` keeps the chip (the current page
  in a nav); `aria-disabled='true'` dims the link and drops its hover
- no underline on any link, a `.pill`, `.card` or `.menu-item` link
  included (`text-decoration: none`), and, on a text link, `width:
  fit-content`, so a `.stack` or grid never stretches one into a full-width
  bar: a link is words in a line
- one target: inside anything pressable (a `button`, an `a[href]`, a
  `summary`, or an element with a pressable role such as `button`,
  `menuitem`, `option` or `tab`) every child takes `pointer-events: none`,
  so a press on an icon, label or image lands on the control and
  `event.target` is the control. A control nested on purpose (`a[href]`,
  `button`, a field, a `label`, `summary`, a `[tabindex]`) takes pointer
  events back
- state classes `.is-hover`, `.is-active`, `.is-focus` and `.is-disabled`,
  honoured by every part beside the pseudo-classes, so a specimen page can
  pin a state
- motion stops under `prefers-reduced-motion`

Knobs: `--gap` on `.stack` and `.row`; on a text link: `--link-pad-y`
(`--space-2`), `--link-pad-x` (`--space-6`), `--link-radius`
(`--radius-control`), `--link-bg-hover` (`--fill`), `--link-bg-press`
(`--fill-hover`, also the focus and current fill), `--link-chip` (`''`;
`none` draws none) and `--link-disabled` (an opacity, `0.45`).

### button

```html
<div class="actions">
  <button class="btn quiet">Not now</button>
  <button class="btn">Duplicate</button>
  <button class="btn primary">Save changes</button>
</div>
<button class="icon-btn" aria-label="More">…</button>
```

| Class | Use |
| --- | --- |
| `.btn` | Default: a fill one shade off its surface. |
| `.btn.primary` | The one accent action in a view. |
| `.btn.danger` | Loses something. |
| `.btn.quiet` | The third choice, beside a default or primary, never alone. |
| `.btn.small` | A denser row; it keeps a 44px hit area. |
| `.btn.util` | A control for the surface it sits on, not a choice: a disclosure ("Add details") or a tool. Clear at rest, tight side pad, icon and label; it keeps a 44px hit area. |
| `.icon-btn` | A 1:1 circle, clear at rest. Needs `aria-label`, which `tips()` shows as its [tooltip](#tooltip). |
| `.actions` | A row of buttons, `--space-8` apart, end-aligned. |

| `.btn.outline` | A rim instead of a fill. |

The height is `--control-h`, as a min-height, so a two-line option grows.
The side padding is derived from the height so it is twice the top padding
(measured from the outer edge, rim included). `aria-busy="true"` spins a ring
over the label. Disabled and `aria-disabled="true"` dim to `--btn-disabled`
with a default cursor, but still take a click, so an aria-disabled button
can say why it is off.

Knobs: `--btn-h`, `--btn-line`, `--btn-radius`, `--btn-bg`, `--btn-bg-hover`,
`--btn-bg-press`, `--btn-fg`, `--btn-fg-hover`, `--btn-rim`, `--btn-rim-w`,
`--btn-font-size`, `--btn-gap`, `--btn-pad-x` (default the derived side pad),
`--btn-pad-y` (`0`), `--btn-font` (default the composed shorthand),
`--btn-lift` (a hover filter, `none`), `--btn-press` (`scale(0.98)`),
`--btn-blur` (a backdrop-filter, `none`), `--btn-text-wrap` (`nowrap`),
`--btn-align` (`center`: justify-content), `--btn-text-align` (`center`:
text-align, for a label that wraps), `--btn-disabled` (`0.45`),
`--btn-busy-size` (`18px`), `--btn-busy-w` (`2px`), `--btn-busy-ring`
(`''`; `none` draws no ring, for a page with its own); on `.btn.small`:
`--btn-hit` (the hit area's height, `--control-h`), `--btn-hit-area` (`''`;
`none` draws none), `--btn-shadow` (a box-shadow, `none`; keyboard focus
shows `--focus-glow` instead). Keyboard focus shows the pressed fill
(`--btn-bg-press`, `--icon-btn-bg-press`) inside the button's own padding,
without the press transform, and the pressed fill stays while the button is
on (`aria-pressed='true'`, `aria-expanded='true'`, `aria-current`); disabled
drops hover and press and keeps focus; on `.icon-btn`: `--icon-btn-size`,
`--icon-btn-fg`, `--icon-btn-bg-hover`, `--icon-btn-bg-press`,
`--icon-btn-disabled` (an opacity, `0.45`),
`--icon-btn-icon` (the icon's box, 0.4 of the circle), `--icon-btn-glyph`
(the font size for a text glyph like `×`, 1.25× the box, so its ink matches
an svg's) and `--icon-btn-glyph-lift` (`0.08em`: raises a glyph to the
middle of the circle; tuned for the default system font, so a theme with its
own `--font-ui` adjusts it, `0` for Arial or Times; an svg needs none);
`--icon-size` for an svg inside either (it overrides the
icon button's box).

```css
.btn.ink { --btn-bg: var(--text); --btn-bg-hover: color-mix(in oklab, var(--text), var(--surface) 20%); --btn-fg: var(--surface); }
```

### field

```html
<label class="field">
  <span class="label">Email</span>
  <input class="input" type="email">
  <span class="hint">We never share it.</span>
</label>
<label class="check"><input type="checkbox"><span>Email me</span></label>
```

- `.input` styles `input`, `textarea` and `select` (`appearance: none` with
  a drawn caret).
- `.field.invalid` turns the rim and hint `--danger`.
- Keyboard focus (`:focus-visible`, which a text field matches on any focus,
  or `:focus-within` for a wrapper) turns the rim to the accent, and that is
  the whole focus look: no ring. Disabled (`:disabled`,
  `aria-disabled='true'`) sinks the field and drops its hover. A `.check` box shows a pressed halo (`--fill-press`) on keyboard focus.
- `.check` puts the tick at the top of a label, centred on its first line,
  so a long label wraps under itself.

Knobs: `--input-h`, `--input-line`, `--input-rim-w`, `--input-radius`,
`--input-bg`, `--input-fg`, `--input-rim`, `--input-rim-hover`,
`--input-rim-focus`, `--input-pad-y` (derived from the height),
`--input-pad-x` (`--space-12`), `--input-pad-end` (`--input-pad-x`),
`--input-bg-hover`, `--input-bg-focus` (on `:focus-within`, so a wrapper
`.input` lights with its `<input>`), `--input-shadow` (`none`),
`--input-font`, `--input-rim-style` (`solid`; `none` for a wrapper with no
rim, so a 0-width rim computes as no border), `--input-align` (align-items,
`normal`) and `--input-gap` (gap, `normal`) for a wrapper laid out as a row; `--field-gap` on `.field` (a `<fieldset>` works: its margin,
padding and border reset); `--check-gap`, `--check-pad-y`, `--check-fg`,
`--check-font`, `--check-line`, `--check-disabled` (an opacity, `0.45`,
when its box is disabled) on `.check`; `--tick` on a `.check` input.

### card

```html
<div class="card">
  <div class="card-head"><h3>Weekly digest</h3><p>Every Monday at 9:00</p></div>
  <div class="inset">Inner boxes keep a concentric corner.</div>
  <div class="actions"><button class="btn primary">Turn on</button></div>
</div>
```

- `.card` is a padded raised surface that stacks its children with one gap.
- `.card.flat` swaps the shadow for a rim.
- `.inset` is a box inside a card. Its radius is the card's radius minus
  its padding.
- The card is only as big as what it holds; it never stretches to fill a
  column.
- A card that scrolls is split into sections. Once it holds a `.card-body`
  (a vertical scroll view) or a `.scroll` as a direct child, the card stops
  padding itself and each section (`.card-head`, `.card-body`, `.scroll`,
  `.card-foot`) reaches its edges and pads its own inset (`--inset`, the
  card's `--card-pad`). The card's outer edges get the full inset; where
  two sections meet each pads half of `--card-gap`, so the space you see
  between them is one gap and scrolled content runs right up to the
  neighbouring section instead of stopping at a padding line. The head sits
  outside the scroll view, so it stays put while the body scrolls.

```html
<article class="card">
  <header class="card-head"><h3>designrail</h3></header>
  <div class="card-body"><p>The design foundation every web project builds on.</p></div>
  <div class="row scroll"><span class="pill">JavaScript</span><span class="pill">design system</span><span class="pill">css</span></div>
  <footer class="card-foot"><a href="#">Read more</a></footer>
</article>
```

Knobs: `--card-pad`, `--card-gap`, `--card-radius`, `--card-bg`,
`--card-shadow`, `--card-rim`, `--card-blur` (a backdrop-filter, `none`),
`--card-fg` (`inherit`), `--card-align` and `--card-align-content`
(`normal`), `--card-type` (the whole font shorthand; `initial`, so the font
inherits).

### pill

```html
<span class="pill accent"><span class="dot"></span>Live</span>
<span class="pill danger">Failed</span>
Comments <span class="count">12</span>
```

- `.pill` takes `.accent`, `.danger`, `.success` or `.warning` to tint it by
  what it says.
- `.dot` is a leading mark.
- `.count` is a number beside its label, with tabular figures.

Knobs: `--pill-tone` (the colour it says; the tinted variants mix their
background from it), `--pill-bg`, `--pill-fg`, `--pill-pad-y`, `--pill-pad-x`,
`--pill-radius`, `--pill-font`, `--pill-blur` (a backdrop-filter, `none`),
`--pill-text-shadow` (`none`); on `.count`: `--count-bg`, `--count-fg`,
`--count-font`, `--count-pad-x`, `--count-h`, `--count-radius`. A
`button.pill` draws no browser border. A pill that is a `<button>` or a link
has the five states: `--pill-bg-hover` (`--fill-hover`) on hover,
`--pill-bg-press` (`--fill-press`) on press, keyboard focus and while
`aria-pressed`, `aria-selected` or `aria-current`, and `--pill-disabled`
(`0.45`) when disabled; the tinted variants mix both fills from their tone.

### dropdown

```html
<div class="dropdown">
  <button class="btn" aria-haspopup="menu" aria-expanded="false">Sort</button>
  <div class="menu" role="menu" hidden>
    <button class="menu-item" role="menuitem">Newest</button>
    <div class="menu-sep"></div>
    <button class="menu-item" role="menuitem">Reset</button>
  </div>
</div>
```

```js
import { dropdowns } from './ui/dropdown.js';
dropdowns(); // once; it delegates, so dropdowns added later work too
```

- Click opens and closes the menu.
- Arrow keys, Home and End move between items; Escape closes the menu and
  returns focus; Tab and an outside click close it.
- `.menu.end` aligns the menu to the right edge.
- `[aria-checked='true']` marks the current item. It, `aria-selected` and
  `aria-current` keep the item's press fill, which keyboard focus also
  shows; a disabled item dims and drops its hover.

Knobs: `--menu-pad`, `--menu-radius`, `--menu-bg`, `--menu-shadow`,
`--menu-min-w`, `--menu-item-h`, `--menu-gap` (between rows, `0`),
`--menu-rim` (an inside rim that takes no room, `transparent`), `--menu-fg`
(the text colour, `inherit`), `--menu-origin` (where it grows from,
`top left`; `.end` sets `top right`). A `.menu` that is a `[popover]` draws
no browser rim: its rim is `--menu-rim`. On `.menu-item`:
`--menu-item-bg-hover` (`--fill`), `--menu-item-bg-press` (`--fill-hover`)
and `--menu-item-disabled` (an opacity, `0.45`).

### toast

```js
import { toast } from './ui/toast.js';
const dismiss = toast('Link copied', { action: { label: 'Undo', onClick: undo }, timeout: 4000 });
```

- Toasts stack in one polite live region at the bottom of the page.
- Each has at most one action, and closes after `timeout` ms (`0` keeps it
  open).
- The text is set with `textContent`, so a message is never parsed as HTML.

Knobs: `--toast-bg`, `--toast-fg`, `--toast-radius`, `--toast-max-w`,
`--toast-pad-y`, `--toast-pad-start`, `--toast-pad-end` (a toast ending in a
button sets it to `--space-8`), `--toast-rim`, `--toast-shadow`,
`--toast-gap`, `--toast-font` (the size), `--toast-type` (the whole font
shorthand, `initial` so the font inherits; set `--toast-font` to its size).

### sheet

```html
<dialog class="sheet" id="rename">
  <header class="sheet-head"><h2>Rename project</h2>
    <button class="icon-btn sheet-close" aria-label="Close" onclick="this.closest('dialog').close()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></header>
  …
  <footer class="actions"><button class="btn quiet">Cancel</button><button class="btn primary">Rename</button></footer>
</dialog>
```

- Built on the native `<dialog>`: `el.showModal()` gives a focus trap,
  Escape and an inert background.
- At most 420px wide; on screens under 520px it becomes a bottom sheet that
  respects the safe area. That modal sizing applies to `dialog.sheet` only:
  a `.sheet` on another element is placed by its page (a bottom dock, a
  side panel).

Knobs: `--sheet-pad`, `--sheet-gap`, `--sheet-width`, `--sheet-radius`,
`--sheet-bg`, `--sheet-rim`, `--sheet-rim-w`, `--sheet-shadow`,
`--sheet-blur`, `--sheet-fg`, `--sheet-border-w` (`0`) and
`--sheet-border-style` (`none`): a real border in `--sheet-rim` that can
leave sides out (`1px 0 0` is a top-only rim, for a sheet on the page's
foot; set `--sheet-rim-w: 0` beside it), `--sheet-align-content`
(`normal`). The gap applies to any sheet laid out as flex or grid, open or
not.

### tooltip

```html
<button class="icon-btn" aria-label="Share">…</button>      <!-- shows "Share" -->
<a class="nav-icon" href="/rss" data-tip aria-label="RSS">…</a>   <!-- shows "RSS" -->
<button class="btn" data-tip="Saves a copy">Duplicate</button>
<a href="/docs" title="Read the docs">Docs</a>              <!-- taken over -->
```

```js
import { tips } from '@rickycourtes/designrail/foundation.js';
tips(); // once; it delegates, so controls added later get one too
```

- Every `.icon-btn` with an `aria-label` gets a tooltip with no extra markup.
- `data-tip="Text"` shows Text; an empty `data-tip` shows the `aria-label`.
  `data-tip="off"` opts an element out. Long descriptions are fine: the tip
  wraps in balanced lines and keeps the text's own line breaks.
- A `title` is taken over: it moves to `data-tip`, and to `aria-label` when
  it was the element's only name (or `aria-description` when the element
  already has a different one), so the browser's slow, unstyled tooltip
  never shows. `tips({ titles: false })` leaves titles alone.
- It shows on mouse hover and on keyboard focus at once (`--tip-delay`
  makes it wait), and never on touch. Escape, a press or leaving hides it.
- It looks and moves like the control it belongs to. Its background is the
  colour the control shows (its own background, or a hover chip drawn in
  `::before`/`::after`, blended with the page behind it when see-through),
  so a gray chip gets a gray tip and a green button a green one. `--tip-bg`
  on the control picks another. Its text is black or white, whichever
  contrasts more with that background: never under 4.5:1. It fades in and
  out on the control's own hover transition, with the same duration, easing
  and delay, so a hover with no transition gets an instant tip. It follows the control through scrolling, resizing and
  zoom, and hides once the control is out of sight or removed.

Where it goes, for any control in any view:

1. **From the drawn box.** The gap (`--tip-offset`, 4px) is measured from
   what you see: the control's box grown by `--tip-outset`, set on the
   control when it draws a hover chip or ring outside itself. A link that
   wraps onto two lines uses the line under the pointer.
2. **Inside the page and the screen.** The tip keeps to the page column:
   the content box of the outermost ancestor inset from the screen (side
   padding or a max-width), so it lines up with the page's text and never
   runs into the gutter. `data-tip-bound` on an ancestor names a different
   column. Within that, the visual viewport (pinch zoom, the on-screen
   keyboard, the scrollbar) less `--tip-edge-*` (8px, or the safe-area
   inset where that is larger). A control fixed outside any column uses
   the screen alone.
3. **Below first.** Then above, then right, then left. `data-tip-side`
   (`top`, `left`, `right`) changes which comes first. While the tip is up,
   the side it is on is kept as long as it fits, so it never flickers.
   On each side the tip may wrap narrower to fit the room there, but never
   under 96px.
4. **Then wider.** A long description that fits nowhere at `--tip-max-w`
   tries each side again as wide as it allows. Still nothing: the side with
   the most room, the tip cut to fit. Only a control that fills the whole
   screen has no free side, so only then does the tip cover it.
5. **Centred, then slid.** Along its side it centres on the control and
   slides to stay inside, so a control in a corner keeps its tip on screen.
- It is one `[popover]` in the top layer, so no `overflow` clips it, and it
  uses no pseudo-element on the control. It is `aria-hidden`: the control's
  own name is what a screen reader hears. Phones never hover, so a tooltip
  only repeats what the control already says.

Knobs, set in a `.tip` rule of your own (the script builds the element, so
it takes no variant class): `--tip-bg` (the control's colour, else
`--text`; setting it here turns the matching off), `--tip-fg` (black or
white by contrast), `--tip-duration` and `--tip-ease` (the fade; the
control's hover transition, else instant),
`--tip-radius`, `--tip-pad-y`, `--tip-pad-x`, `--tip-font`, `--tip-max-w`
(`280px`), `--tip-shadow`, `--tip-offset` (the gap, `--space-4`),
`--tip-delay` (`0ms`), `--tip-edge-top`, `--tip-edge-right`,
`--tip-edge-bottom`, `--tip-edge-left` (`--space-8` or the safe-area inset).
On the control: `--tip-bg` (the tip's colour), `--tip-outset` (how far its drawn box reaches past its own,
`0`); an icon with a hover chip 6px outside it sets
`--tip-outset: var(--space-6)`.

### nav

The site header: a brand on the left, page links and icon actions on the
right; on a phone the brand and icons share a row and the links go under
them. `.nav` (wraps, `--space-40` minimum height), `.brand` with `.brand-name`,
`.nav-back`, `.nav-end` holding `.nav-group` (links) and `.nav-actions`
(icons), `.nav-icon` (a 44px hit area around a 20px icon). Every link keeps the text
colour and wears the text-link chip on hover, press and focus. Knob: `--nav-gap`
(the space below, `--space-64`).

### icon

`.app-icon`: an app icon as a squircle (`--radius-icon`) with a hairline rim.
`.app-icon.lift` adds a soft shadow. Knobs: `--icon-rim`, `--icon-lift`.

### code

Inside a `.page`, `code` sits on `--border` in the mono face and `pre` is a raised
box. `.codeblock` is a well (`--code-bg`) whose code is `--code-arg` and whose
`.cmd` span is `--code-cmd`; its `.copy` button (a `data-copy` text, `.idle`
and `.done` spans) shows on hover or focus. `copyCode()` from `foundation.js`
wires it.

### foot

The page's last row: a line above, muted small text, and a theme toggle
(`.icon-btn.theme-toggle` holding `.theme-moon` and `.theme-sun`; the glyph for the
theme a press switches to shows). Knob: `--foot-gap` (`--space-64`).

### text

`.display` (the page's first heading, `--font-size-heading` up to
`--font-size-display`; `--display-max` raises the top), `.lede`, `.meta`, `.prose`
(Markdown's flat blocks as a column), `.article` (a reading page: blocks stop at
44rem, `.back`, `.title-row`), `.plain`, `.details`, `.timeline`, `.notice` and
`.form`. `--font-size-prose` (16px) sets reading text.

### grid

`.grid` (auto-fill columns of 16rem; `.grid.wide` 17rem), `.card.link` (a card whose
`h3 a` covers it: lifts on hover, rim lights, a press settles it; with `.media`, a
16:10 cover image, a `.card-foot` and a `.more`), and `.pill-row` (one line of pills
that scrolls sideways with no scrollbar; add `.row .scroll`). `cardLinks()` from
`foundation.js` hands a click on a card's pill row to its link.

## Design rules

These are the base rules. They ship in the package as
`@rickycourtes/designrail/rules/DESIGN.md`, and every project on designrail
follows them as written. The `DESIGN.md` that `init` writes extends them:
it starts `Extends @rickycourtes/designrail/rules/DESIGN.md` and appends the
project's own rules under "Project rules". A project rule adds something
the base doesn't say; one that reuses a base `{id}` fails `check`
(`rules-override`). Each bullet is tagged `{id · how it is checked}`:

- `check`: `designrail check` fails a change that breaks it.
- `audit`: `designrail audit` reports it.
- `eye`: a person or agent has to look.

**Tokens**
- Read semantic tokens, never a literal. `{tokens.no-hardcoded · check: hardcoded}`
- Primitives are for token files; the space, radius and font-size steps are
  the exception. `{tokens.semantic-only · check: primitive-direct}`
- Every `var()` resolves. `{tokens.resolves · check: unresolved}`
- A token nobody reads goes. `{tokens.used · check: unused}`
- The theme sets the core tokens; the rest derive. `{tokens.core · check: contract}`
- One accent; other colours only say a state. `{tokens.one-accent · eye}`
- Spacing sits on the grid. `{tokens.grid · audit}`

**Parts**
- Use the part we have; never draw it again. A new look is a variant in the
  part's own file. `{parts.reuse · audit}`
- Build on the foundation; restyle a part with its knobs on a variant, never
  where it is used. `{parts.knobs · check: part-restyle}`
- No copy-pasted rule blocks. `{parts.no-duplicates · check: duplicate-block}`
- Don't restate the foundation: a declaration it already gives the same
  selector goes. `{parts.no-repeats · check: redundant}`
- A button is a choice with a shape and a label naming its result; quiet is
  the third choice. `{parts.buttons · eye}`
- An icon button is a 1:1 circle with an `aria-label`. `{parts.icon-button · eye}`
- Every interactive element has five states: default, hover, focus-visible (its active fill, never an outline or bare `:focus`), active (which stays while current or on) and disabled (no hover or active). `{parts.states · check: interaction-states}`
- A text link is never underlined; its hover is its chip. `{parts.link-underline · check: link-underline}`
- A text link is words in a line, never a full-width bar; a row to tap is a
  part. `links()` checks the live page. `{parts.link-inline · check: link-inline}`

**Layout**
- Siblings get their gap from the container; `margin: auto` is placement. `{layout.gap · check: sibling-margin}`
- Space is proximity: inside a group < between groups < padding. Links and
  icon buttons in one header are two groups. `{layout.proximity · eye}`
- A filled box pads every side, ends equal; a labelled control's side pad is
  twice its top pad. `{layout.padding · eye}`
- Nothing pads around a scroll view, the page included: it reaches its
  container's edges and insets its content itself. A box holding one splits
  into sections that each pad, half the gap where two meet. `check` sees
  what CSS alone settles; `scrollInsets()` checks the live page.
  `{layout.scroll-inset · check: scroll-inset}`
- Nothing bleeds past the screen; the page never scrolls sideways. Grid
  track minimums are capped (`minmax(min(X, 100%), 1fr)`), widths are
  `100%`, not `100vw`. `bleeds()` checks the live page. `{layout.no-bleed · check: no-bleed}`
- Concentric corners: inner radius = outer radius − padding. `{layout.concentric · eye}`
- 44px touch targets. `{layout.targets · eye}`

**Technique**
- A bigger hit area comes from the target, not cancelled padding. `{technique.hit-area · check: cancel-margin}`
- No margin works out a difference of tokens. `{technique.no-undo · check: margin-math}`
- Centre with grid. `{technique.centre · check: abs-center}`
- No `!important` against a part. `{technique.no-important · check: important-override}`
- No selector repeated to win. `{technique.specificity · check: specificity-hack}`
- A full-screen height is `100dvh`. `{technique.viewport · check: viewport-vh}`
- A ratio is `aspect-ratio`. `{technique.aspect-ratio · check: padding-ratio}`
- Lay out with flex or grid. `{technique.no-floats · check: float-layout}`
- Hide text for screen readers with `.sr-only`. `{technique.sr-only · check: sr-only-copy}`

An exception says why: `/* designrail-ignore: reason */` on its own in the
block. Without a reason it doesn't count.

**Type and motion**
- Sentence case, no tracked-out capitals. `{type.case · check: tracked-caps}`
- Motion uses the duration and easing tokens and stops under reduced motion. `{motion.tokens · eye}`
- What animates in animates out: the same tokens, the reverse movement, and
  removed only when the exit has finished. `{motion.exit · check: animate-out}`
- An exit is never cut off: hide with `opacity` and `visibility`, not
  `display: none`. `{motion.no-cutoff · check: animate-cutoff}`

A project can turn a rule up, never down: `rules` can raise a `warn` to
`error`, and `check` and `audit` refuse a config that lowers one.

## Configuration

`designrail.config.json` at the project root. `init` writes it, every key is
optional, and `schema.json` validates it.

```json
{
  "foundation": "0.2.0",
  "ejected": [],
  "include": ["."],
  "exclude": ["dist", "build", "out", "coverage", "vendor", "**/*.min.*", "**/*.map"],
  "tokens": ["tokens/primitives.css", "tokens/semantic.css"],
  "parts": "ui",
  "specimens": [],
  "grid": 4,
  "colorTolerance": 0.01,
  "snap": 1,
  "semanticOnly": true,
  "allowPrimitives": ["--space-", "--radius-", "--font-size-"],
  "runtimeTokens": [],
  "rules": {
    "hardcoded": "error",
    "unresolved": "error",
    "primitive-direct": "warn",
    "duplicate-block": "error",
    "unused": "warn",
    "tracked-caps": "warn",
    "contract": "warn",
    "part-restyle": "warn",
    "redundant": "warn",
    "token-scope": "error",
    "rules-override": "error"
  },
  "duplicates": { "minDeclarations": 3 },
  "maxFileBytes": 1500000
}
```

| Key | Meaning |
| --- | --- |
| `foundation` | The foundation version the project is on. `init` writes it; `upgrade --write` moves it. |
| `ejected` | Parts the project owns a copy of (`eject` writes it). |
| `include` | Folders to scan. |
| `exclude` | Globs left out. `.gitignore` entries, `.git`, `node_modules` and `.designrail` are always left out too. |
| `tokens` | The token files. Stylesheets that are mostly custom properties on `:root` (or `html`, `:host`, `[data-theme]`) count as token files even if unlisted. |
| `parts` | Where the project's own parts live, and where `eject` copies one. Each file in it is one part to `audit`. |
| `specimens` | Globs for specimen pages, which show parts side by side on purpose. They're left out of `audit`'s part-family and repeated-markup checks. `init` sets it when it finds the page `specimens` writes. |
| `grid` | The spacing grid in px. |
| `colorTolerance` | ΔE (OKLab) below which two colours are the same colour. 0.01 merges `#3b82f6` and `#3b83f6` but keeps `#ffffff` and `#fafafa` apart. |
| `snap` | px within which `extract` merges lengths and `fix --snap` maps one to a step. |
| `semanticOnly` | Report primitives read outside token files, and keep `fix` from writing them there. |
| `allowPrimitives` | Primitive prefixes allowed anywhere. |
| `runtimeTokens` | Custom properties set from JS, as names or prefixes, so they count as defined. Calls like `setProperty('--x', …)` are found on their own. |
| `rules` | `error`, `warn` or `off` per check rule. A level may only rise above its default (`warn` → `error`). |
| `duplicates.minDeclarations` | How many declarations rule blocks must share to count as identical or near duplicates (default 3, at least 2). At 2, state rules (`:hover`, `:focus`…) still need 3. |
| `maxFileBytes` | Larger files are skipped. |

The foundation's rules are the floor. `check` and `audit` exit 2, naming
each key, when the config loosens one:

- a `rules` level below its default (`"unused": "off"`, `"hardcoded": "warn"`),
- `semanticOnly: false`,
- an `allowPrimitives` entry outside the default three,
- `duplicates.minDeclarations` above 3.

To exempt a single declaration, put `/* designrail-ignore */` (or
`/* measured */`) inside its value, before the `;`, for example
`margin-top: -3px /* measured */;`. It is then left out of the hardcoded,
scale and duplicate counts, and `fix` leaves it alone.

The technique rules judge a whole block, so their exemption is a comment on
its own inside the block, with the reason:
`.embed { /* designrail-ignore: third-party widget floats itself */ float: left; }`.
An ignore with no reason still reports the hit, saying it needs one.

## What it reads

| Source | Read as |
| --- | --- |
| `.css`, `.scss`, `.less`, `.pcss` | Rules, native/SCSS/Less nesting with `&`, `@media`/`@container`/`@supports`/`@layer`. `@keyframes` and `@font-face` contents are not counted as usage. |
| `.html`, `.vue`, `.svelte`, `.astro` | `<style>` blocks (`lang="scss"` too), `style=""` attributes, `<script>` contents, and the markup. |
| `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs`, `.cjs` | `css`` `, `styled.x`` `, `styled(X)`` `, `createGlobalStyle`, `keyframes`; `style={{…}}`, `sx={{…}}`, `Object.assign(el.style, {…})` and `el.style.prop = '…'` (known CSS properties only, so config objects stay out); JSX markup; `var(--x)` reads, quoted names read by script (`getPropertyValue('--x')`, `tok('--x')`, which count as reads for `unused` and are never `unresolved`), and `setProperty('--x')` writes. |
| Class strings anywhere | Tailwind arbitrary values: `p-[13px]`, `bg-[#fafafa]`, `rounded-[10px]`, `text-[15px]`/`text-[#333]`, `shadow-[…]`, `z-[…]` and the rest. |

Values are recognised in every notation:

- **Colours**: hex (3, 4, 6 or 8 digits), `rgb()`/`rgba()`, `hsl()`/`hsla()`,
  `oklch()`, `oklab()` and all 148 named colours.
- **Lengths**: px and rem.
- **Times**: ms and s.
- **Other**: `cubic-bezier()`, font stacks, weights, shadows and z-index.

`0` and hairlines (2px or less) in spacing and radius are measurements, not
scale steps, so they are ignored.

## CI and git hooks

```bash
npx designrail check --install-hook
```

This adds `designrail check --staged` to `.git/hooks/pre-commit`.

In GitHub Actions:

```yaml
- uses: actions/checkout@v4
  with: { fetch-depth: 0 }
- run: npx designrail check --base origin/${{ github.base_ref }}
```

Both fail only on what the change adds. The project's existing drift is the
baseline in git; there is no baseline file to maintain.

## Coding agents

`designrail init --agents` adds this to `CLAUDE.md` or `AGENTS.md`:

> Before touching UI, read both rule files: designrail's base rules
> (`node_modules/@rickycourtes/designrail/rules/DESIGN.md`) and this
> project's `DESIGN.md`, which extends them. Build from the parts in `ui/` and the
> tokens in the token files, on top of the designrail foundation
> (`@rickycourtes/designrail/foundation.css`). Restyle a foundation part with its knobs on a
> variant, never by editing it; never type a colour, spacing, radius or font
> size by hand. Run `npx designrail check` before committing; `npx designrail
> trace <selector>` shows where a value comes from. A part the foundation
> lacks: write it in `ui/` from tokens; `npx designrail eject <part>` only to
> own a copy.

Every command's `--json` output is one line, small enough for an agent to
read whole.

## Library API

```js
import { loadProject, buildModel, audit, extract, planFix, hits } from 'designrail';

const model = buildModel(await loadProject('.', { cache: true }));
const report = audit(model);          // { score, breakdown, colors, scales, blocks, parts, markup, … }
const tokens = extract(model);        // { primitives, semantic, dark }
const plan = planFix(model, { snap: false }); // { edits: Map<file, [{ start, end, text, from, line }]>, missed }
const problems = hits(model);         // [{ rule, level, file, line, msg, key }]
```

The package also exports:

- `toCss`, `toDtcg`, `applyFix`
- `baselines` and `added` (the git diff mode)
- `traceSelector`, `traceToken`, `specimens`
- `findFoundation`, `planUpgrade`, `applyUpgrade`, `ejectParts`
- `scopeOf`, `planScopeFix`, `applyScopeFix`
- `PARTS`, `CONTRACT`
- the low-level readers `analyze`, `parseCss`, `parseColor` and `literals`

They give the same answers as the CLI.

## Performance

- **Single-pass readers**: a forgiving CSS reader and tag scanner instead of
  PostCSS or Babel, with value offsets kept so `fix` edits text in place.
- **Worker threads**: when more than 150 files need parsing, they are split
  across up to 8 workers.
- **A cache in `.designrail/cache.json`**: keyed by each file's size and
  mtime, so a rerun reads only what changed. The folder ignores itself in
  git, and `--no-cache` skips the cache entirely.

On Popup (290 files), a cold scan takes 93 ms, a cached one 11 ms, and the
whole process about 0.05 s.

## Limits

- **Detection is heuristic.** Role detection uses class names, so a button
  called `.go` is not seen as a button. Semantic inference picks the most
  used value for each job. Read `extract`'s comments and rename what it got
  wrong; `fix` and `check` follow your names.
- **Indented `.sass`** syntax is not read.
- **Dynamic values are not read.** Values built at runtime (template strings
  with interpolations, computed class names) are skipped.
- **A var() in a plain JS file never fails `unresolved` or
  `primitive-direct`**, because it may be a string in a test or a tool. It
  still counts as a read for `unused`.

## Releasing

A release is a version tag. `.github/workflows/publish.yml` publishes it to
npm with provenance through npm trusted publishing, so there is no token or
secret. The package's trusted publisher on npmjs.com names this repo and
`publish.yml`.

1. Add the version's entry to `kit/changes.json` (`renamed`, `added`,
   `removed`, `notes`) and to `CHANGELOG.md`. `upgrade` reads the first; a
   test fails if the current version has no entry.
2. Bump `"version"` in `package.json`.
3. Tag and push: `git tag -a vX.Y.Z -m vX.Y.Z && git push origin vX.Y.Z`.

The workflow checks that the tag matches `package.json` before it publishes. Patch releases (bug fixes, new knobs, new parts) are
safe for every project to take automatically. Anything that renames or
removes a token or class is a minor release in 0.x (a major release from
1.0 on), and must carry its renames in `changes.json`.

## Developing designrail

```bash
npm test                                  # mdtest: Markdown specs in test/*.md, checked by Claude
npx mdtest --list                         # list the Markdown tests (free, no Claude calls)
node bin/designrail.js audit fixtures/messy
```

| Path | What |
| --- | --- |
| `bin/designrail.js` | Entry point. |
| `src/cli.js` | Commands and flag checking. |
| `src/project.js` | Config, file walk, cache, workers. |
| `src/sources.js`, `src/css.js`, `src/markup.js`, `src/values.js` | Readers: files → rules, declarations with offsets, literals, markup fingerprints. |
| `src/model.js` | Token files, definitions, uses, hardcoded occurrences. |
| `src/audit.js`, `src/extract.js`, `src/fix.js`, `src/check.js`, `src/trace.js`, `src/specimens.js`, `src/kit.js`, `src/upgrade.js`, `src/init.js` | One per command. |
| `src/contract.js` | The semantic contract. |
| `src/tokens.js` | Token index: each token resolved and classified. |
| `src/report.js` | Terminal and HTML output. |
| `kit/` | The foundation: `foundation.css`/`.js`, `tokens.css`, `parts/`, and `changes.json` (one entry per release, read by `upgrade`). |
| `rules/DESIGN.md` | The rules `init` installs. |
| `fixtures/messy` | A small project with planted problems, used by the tests. |

`fixtures/messy` plants:

- three blues that look the same
- `.card`, `.panel` and `.product-tile` with near-identical styles
- three button families
- card markup copied across pages
- off-grid spacing
- a Tailwind arbitrary value, a JSX style object and a styled-component
