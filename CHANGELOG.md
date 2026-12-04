# Changelog

Every foundation release also has an entry in `kit/changes.json`, which
`designrail upgrade` reads to move a project forward.

## Unreleased

- `designrail init --starter`: plug-and-play for a new app. It adds the
  foundation's CSS, a theme file and one `start()` call to the entry the app
  already has (`src/main.*`, `src/index.*`, or a Next.js `app/layout.*`,
  through a `'use client'` component), so the next `npm run dev` is on
  designrail. Running it twice changes nothing.
- `start()` in `foundation.js` turns on every part's behaviour (dropdowns,
  tooltips, copy buttons, card links) in one call, and `{ checks: true }` adds
  the dev-only layout warnings. A second call does nothing, so React StrictMode
  and hot reloads never double a listener.

## 0.14.2

- The README and package.json link the live demo.

## 0.14.1

- `designrail specimens`: the field example's Plan is a custom dropdown
  (`.dropdown`, `.menu`, `menuitemradio`), not a native `<select>`.

## 0.14.0

- A project barely styles. Six new parts hold what every site rewrote: `nav`
  (the header), `icon` (`.app-icon`), `code` (`code`, `pre`, `.codeblock` and
  `copyCode()`), `foot` (the last row and the theme toggle), `text` (`.display`,
  `.lede`, `.meta`, `.prose`, `.article`, `.plain`, `.details`, `.timeline`,
  `.notice`, `.form`) and `grid` (`.grid`, `.card.link`, `.media`, `.pill-row`
  and `cardLinks()`).
- `.page` carries the safe-area insets and `--page-pad-top`/`--page-pad-bottom`
  (0px), glides to anchors and leaves room above their target. `:root` sets
  `color-scheme`, with `data-theme` choosing one.
- New contract roles `--radius-icon` (22.5%) and `--font-size-prose` (16px).
- `token-scope` is an **error**: a custom token is never a foundation token. Its
  name is the project's own, and a foundation name is only ever set, never copied.

## 0.13.0

- Code colours are contract roles: `--code-bg` (the sunken well), `--code-cmd`
  (a command or keyword) and `--code-arg` (a value), with light and dark values
  that follow the theme. A project's own code colours are theme values; one that
  matches the defaults can drop them.

## 0.12.0

- The scales no longer have holes a project fills itself. Added `--space-20`,
  `--space-40`, `--space-64`, `--radius-4`, `--radius-6`, `--radius-12`,
  `--font-size-14`, `--font-size-16`, `--font-size-18`, `--font-size-32` and
  `--font-size-48`, plus two contract roles, `--font-size-heading` (32px) and
  `--font-size-display` (48px). No part reads them yet: nothing changes in how
  a part looks.
- New command `scope` and rule `token-scope` (a **warn**): every token a project
  defines gets one verdict, by the same three questions in order. The
  foundation defines the name: `redundant` (same value: delete it), `shadows`
  (another value for a scale step) or `theme` (a contract role, the project's
  look). Else the name is a scale step: `gap` (exactly N px: add it to the
  foundation) or `misnamed`. Else it is `custom`, the project's own.
  `scope --write` deletes the redundant declarations that sit alone on a line.
- The base rule `{tokens.scope}` states the decision, so a new token is
  classified, not argued.
- After upgrading, a project's own `--space-20` and friends turn `redundant`:
  run `designrail scope --write`.

## 0.11.1

- Fix: a closing `dialog.sheet` no longer reflows. Its `flex-direction: column`
  was set only on `[open]`, so for the length of the exit (display held open by
  `allow-discrete`) it fell back to a row and the title, text and fields
  jumped sideways. The direction now sits on `dialog.sheet`, open or closed.
  A part's layout must never depend on the state its exit leaves.

## 0.11.0

- New rule `animate-out` (`{motion.exit}`, a **warn**, scored by `audit`): what
  animates in animates out. A finite `animation` on an element (a modal, menu,
  toast) needs a closed state in the same file (`[hidden]`, `.closing`,
  `.leaving`, `[data-state='closed']`, `:not([open])`) with a `transition` or
  `animation`, or a `transition` on the element's base rule. `infinite`
  spinners, scroll timelines and reduced-motion rules are ignored.
- New rule `animate-cutoff` (`{motion.no-cutoff}`, a **warn**): an exit is never
  cut off. The closed state of something that animates set to `display: none`,
  or to `visibility: hidden` that no transition covers, ends the exit on the
  first frame. Instead: `opacity: 0` and `visibility: hidden`, with
  `visibility 0s linear <duration>` in the transition.
- `.menu` and `dialog.sheet` now follow both. The menu closes with the
  reverse of its entrance (a transition, `visibility` held for the duration)
  instead of `display: none`; the sheet and its backdrop transition in and out
  on the native `<dialog>` (`@starting-style`, `allow-discrete`), on a phone
  sliding down as well as up. The `dr-menu-in`, `dr-sheet-in`, `dr-sheet-up`
  and `dr-scrim-in` keyframes are gone.

## 0.10.1

- New rule `link-cover` (`{parts.link-cover}`, an **error**): a link stretched
  over its card (an `a` `::before` or `::after`, absolute, `inset: 0`) needs a
  `z-index`. Without one a later sibling that is a stacking context, such as
  the fade mask on a `.card-body` or `.scroll`, paints over the cover: a press
  on the card's text misses the link and the text stays selectable. `check`
  reports it; instead: `z-index: 1` on the cover, `z-index: 2` on what stays
  pressable above it.

## 0.10.0

- New `.btn.util`: a control for the surface it sits on, not a choice. A
  disclosure ("Add name or company") or a tool. Transparent at rest, muted
  text, small type, `--space-8` side pad, so the hover and open fill hugs the
  icon and label instead of drawing a wide button. It keeps the 44px hit area
  `.btn.small` has, and every state. Knobs are the button's own.
- `{parts.buttons}` names it: `.btn.quiet` is still the third choice, never
  alone; `.btn.util` is not a choice.

## 0.9.1

- No link is underlined, a part drawn as a link included. The base reset
  skipped `.pill`, `.card` and `.menu-item`, and none of them dropped the
  underline itself, so an `<a class="pill">` kept the browser's. Base now
  sets `:where(a[href]) { text-decoration: none; }` on every link.
- `links()` (foundation.js) checks parts for an underline too; only the
  full-width check still skips them.

## 0.9.0

Check before upgrading: children of anything pressable no longer take
pointer events. A child that relied on its own clicks or hover (a
`title` tooltip on an icon inside a button, a handler on a `<span>` in a
link) stops getting them; put that on the control instead.

- One target (base): inside a `button`, an `a[href]`, a `summary` or an
  element with a pressable role (`button`, `link`, `menuitem`,
  `menuitemcheckbox`, `menuitemradio`, `option`, `tab`, `switch`,
  `checkbox`, `radio`), every descendant gets `pointer-events: none`, so a
  press lands on the control: `event.target` is the control, a long press
  on an image in a link card presses the card, and hover never flickers
  between children. A control nested on purpose (`a[href]`, `button`,
  `input`, `select`, `textarea`, `label`, `summary`, a focusable
  `[tabindex]`, `[contenteditable]`) takes them back. Both rules use
  `:where()`, so they carry no specificity.
- New rule `{parts.one-target}` (eye): what you press is one target.

## 0.8.0

Check before upgrading: two new rules are **errors**, so `check` can fail
code that passed on 0.7.x, and text links change look: the base no longer
leaves the browser's underline on them, and a `.stack` or grid no longer
stretches one across its box.

- New rule `link-underline` (`{parts.link-underline}`, an **error**): a text
  link is never underlined. `check` reports any `text-decoration` with
  `underline` (`abbr`, `ins`, `u` and the spelling and grammar error marks
  pass) and a `border-bottom` on a link; `fix` drops the underline.
- New rule `link-inline` (`{parts.link-inline}`, an **error**): a text link
  is words in a line, never a full-width bar. `check` reports a link (`a`,
  `:link`, `:any-link`; parts like `.btn`, `.menu-item` and `.card` pass)
  set to `display: block`, `flex`, `grid`, `table`, `list-item` or
  `flow-root`, or to a `width` or `min-width` of `100%`.
- Text links (base) set `text-decoration: none` and `width: fit-content`.
- `links()` (foundation.js): finds every text link on the live page that
  is underlined or as wide as its container.

## 0.7.2

- `.scroll` and `.card-body` no longer hold vertical swipes. They had
  `overscroll-behavior: contain` on both axes, so a card body (or any
  `.scroll`) with nothing to scroll still bounced on a trackpad and
  swallowed the page's scroll. They now set `overscroll-behavior-block: auto`
  (a vertical swipe chains to the page) and `overscroll-behavior-inline: none`
  (no sideways bounce or back-swipe). `.row.scroll` inherits this and only
  keeps its `overflow-y: hidden`.

## 0.7.1

- `.row.scroll` scrolls sideways only. It inherited `.scroll`'s
  `overflow: auto` and `overscroll-behavior: contain` on both axes, so a
  vertical swipe over a row of pills stopped there and the row bounced on
  its own, clipping its pills, even when nothing in it overflowed. It now
  sets `overflow-y: hidden` and `overscroll-behavior-block: auto` (a vertical
  swipe scrolls the page) and `overscroll-behavior-inline: none` (no
  sideways bounce or back-swipe, so a row that fits stays still).

## 0.7.0

Check before upgrading: `.card-body`, `.card-foot` and `.scroll` are now
kit classes. A project that already used those names for its own boxes gets
the kit's styles on them (a `.card` holding a `.card-body` switches to
sections) and may see `part-restyle` and `redundant` hits. Both new rules
are errors, so `check` can fail code that passed on 0.6.x.

- New rule `scroll-inset` (`{layout.scroll-inset}`, an **error**): nothing pads
  around a scroll view. `check` reports a scroller with a margin along its
  scroll axis, a scroller selected inside a box the same file pads on that
  axis, and padding on `html`, `body` or `:root` (or a margin on `body`).
- `.scroll` (base): a scroll view that insets its content with the
  inherited `--inset`, as padding and `scroll-padding`; `.row.scroll`
  scrolls sideways.
- `.page` (base): the outermost section, a grid whose side columns are the
  inset instead of a padding; it pads no side, so its first and last
  children carry the space. `.bleed` passes the columns down (subgrid) so a
  `.scroll` deeper in can reach the screen's edges.
- Scroll fades on `.scroll` and `.card-body`: each end fades over its own
  inset while there is more to scroll that way (scroll-driven animations;
  `--scroll-fade`, `--scroll-fade-start`, `--scroll-fade-end`).
- `scrollInsets()` (foundation.js): checks the live page for any scroll
  view with padding on a box between it and its scroll parent, or a margin
  of its own, along its scroll axis.
- New rule `no-bleed` (`{layout.no-bleed}`, an **error**): nothing pushes the
  page wider than the screen. `check` reports a responsive grid track
  whose minimum isn't capped by its box (`repeat(auto-fill, minmax(16rem,
  1fr))`; `fix` writes `minmax(min(16rem, 100%), 1fr)`) and a `100vw`
  width in flow. `bleeds()` (foundation.js) reports the outermost boxes
  past the screen's edge on the live page, outside any scroll view.
- `scroll-inset` also matches any box a selector names around the scroller
  (`.shell .main .strip`), not only its whole prefix.
- Sectioned cards: a `.card` holding a `.card-body` or a `.scroll` stops
  padding itself; `.card-head`, `.card-body` (a vertical scroll view),
  `.scroll` and `.card-foot` each pad `--inset`, half of `--card-gap` where
  two meet. Cards without those children are unchanged. `.card` sets
  `--inset: var(--card-pad)`.

## 0.6.2

- `--surface-raised` is derived in oklab (`oklab(from var(--surface) … a b)`)
  instead of oklch. Browsers drop the hue of a near-grey colour in
  `oklch(from …)`, so on a tinted surface (cream, dark green, warm brown)
  cards and other raised boxes turned pink. The lightness curve is the same.
- The README screenshot is regenerated: its dark card was slightly purple.

## 0.6.1

- README: the screenshot is WebP (34 KB, was 89 KB JPG), and
  `npm run screenshot` now writes WebP.
- No foundation changes.

## 0.6.0

- `interaction-states` fails a pressed state that only repeats the hover
  look (`missing: active`, `presses to the same look`): an element whose
  `:active` (or `:has(:active)`) rules set exactly what its hover rules set,
  rules on the same element in a wider context counted together, or a rule
  that sets `--x-press` (`-active`, `-pressed`) to the same value as
  `--x-hover`. It is an error by default, so `check` fails controls that
  passed before; set `rules: { "interaction-states": "warn" }` to ease in.
- `audit`'s States section and the HTML report list these as `active same
  as hover` instead of counting them as having every state.
- No foundation changes.

## 0.5.4

- README: drop the line about where the rules came from.

## 0.5.3

- `interaction-states` is an **error** by default, not a warning: `check`
  (and its git hook) fails a control without all its states. Set
  `rules: { "interaction-states": "warn" }` in `designrail.config.json` for
  the old behaviour.
- It also flags a hover whose element has no pressed state (`missing:
  active`): `:active`, `:has(:active)` for a look lit by a control inside,
  or a state that stays on (`[aria-current]`, `[aria-pressed='true']`,
  `[aria-expanded='true']`, `[aria-selected='true']`, `[aria-checked='true']`,
  `:checked`).
- `audit` has a **States** section: every interactive element and which of
  hover, focus-visible, active and disabled it has, with the ones missing
  a state listed first; the `technique` line says how many have every
  state. The HTML report has the same table.
- Foundation: `.input` shows its focus rim while pressed, its active state.

## 0.5.2

- Every interactive state has its own look: default, then hover a step
  lighter, then focus and active a step lighter again; disabled is the
  default at low opacity. The fill steps were 4% apart and read as one on a
  dark page; `--fill-hover` is now 12% (was 10%) and `--fill-press` 18%
  (was 14%), which every part that steps through them follows.
- `.btn.primary` and `.btn.danger` press to their own deeper shade (the
  accent or danger mixed with 28% and 24% of `--text`) instead of reusing
  the hover fill, so hover and focus/active differ there too.
- A toast's button gets its own press fill (30% of `--toast-fg`) instead
  of falling back to the page's `--fill-press`.

## 0.5.1

- The `designrail` command runs once installed. `bin/designrail.js` was
  published without its executable bit, so `npx designrail` (and
  `node_modules/.bin/designrail`) failed with "Permission denied" on npm
  versions that don't add it at install. It now ships as `0755`, and a
  release test keeps it that way. No foundation changes.

## 0.5.0

- New part, **tooltip** (`parts/tooltip.css`, `parts/tooltip.js`). Call
  `tips()` from `foundation.js` once and:
  - every `.icon-btn` with an `aria-label` shows that label as a tooltip;
  - `[data-tip]` shows its value, or the `aria-label` when empty;
    `data-tip="off"` opts out;
  - every `title` is taken over (moved to `data-tip`, and to the element's
    name when it was the only one), so the browser's tooltip never shows.
    `tips({ titles: false })` leaves them alone.
- It shows on hover and keyboard focus at once (`--tip-delay` adds a
  wait), never on touch. Escape, a press or leaving hides it. One
  `[popover]` in the top layer, `aria-hidden`.
- Placement works for any control in any view: below the control's drawn
  box (`--tip-outset`) by `--tip-offset` (4px), then above, right, left
  (`data-tip-side` picks the first). It wraps narrower to fit a side, widens
  for a long description that fits nowhere, and stays inside the visual
  viewport, clear of the safe-area insets, and inside the page column (the
  outermost inset ancestor, or `[data-tip-bound]`) so it never runs into
  the page's gutter. It follows the control through scroll, resize and
  zoom, and the line of a wrapped link under the pointer.
- Long descriptions wrap in balanced lines and keep their line breaks.
- It wears the control's colour: the background the control shows (its
  own, or a `::before`/`::after` hover chip), blended over the page when
  see-through; `--tip-bg` on the control overrides it. Its text is black or
  white, whichever contrasts more, so at least 4.5:1 on any colour.
- It fades in and out on the control's own hover transition (duration,
  easing, delay), so the two move as one; no transition means instant.
- `foundation.js` ships types (`foundation.d.ts`), so TypeScript projects
  import it without a shim.
- New base rule `{parts.tooltip · eye}`. `kit` and `eject` know the part.
- **Focus is no longer a ring.** Keyboard focus shows each control's own
  pressed look: `.btn` its `--btn-bg-press` fill (no press transform),
  `.icon-btn` its `--icon-btn-bg-press` fill, `.menu-item` its hover fill,
  `.input` its accent rim, a `.check` box a `--fill-press` halo. Each keeps
  its own padding.
- Text links get a chip on hover, press and keyboard focus: a `::before`
  fill outside the text (`--space-2` by `--space-6` by default, wider than
  tall, `--radius-control`), so nothing moves. New knobs on the link:
  `--link-pad-y`, `--link-pad-x`, `--link-radius`, `--link-bg-hover`,
  `--link-bg-press`, `--link-chip`. The link is `position: relative`; a link
  stretched over a card sets `--link-chip: none` and `position: static`.
- `--focus-ring` now defaults to `none` (was `2px solid var(--focus)`).
  It and `--focus-glow` stay as opt-in theme tokens: a theme that wants the
  old ring sets `--focus-ring: 2px solid var(--focus)`.
- **Five states for every interactive element**, a new base rule
  `{parts.states · check: interaction-states}` that replaces the unchecked
  `{motion.focus}`: default, hover, focus-visible (the active fill, never
  an outline or bare `:focus`), active (which stays while current or on)
  and disabled (no hover or active; focus stays, since an aria-disabled
  control is focusable). The kit now follows it everywhere:
  - no bare `:focus` rule is left: base drops its
    `:focus:not(:focus-visible)` reset (browsers draw nothing on a pointer
    focus) and `.input` lights on `:focus-visible` and `:focus-within`;
  - the pressed fill stays while a control is on: `.btn` and `.icon-btn`
    on `aria-pressed`, `aria-expanded` and `aria-current`; a text link on
    `aria-current`; a `.menu-item` on `aria-checked`, `aria-selected` and
    `aria-current`; a button pill on `aria-pressed`, `aria-selected` and
    `aria-current`;
  - disabled (`:disabled`, `aria-disabled='true'`, `.is-disabled`) dims and
    drops hover and press on `.btn` (as before), `.icon-btn`
    (`--icon-btn-disabled`), text links (`--link-disabled`), `.menu-item`
    (`--menu-item-disabled`), `.input`, `.check` (`--check-disabled`) and
    button pills (`--pill-disabled`);
  - `.menu-item` gets `--menu-item-bg-hover` and `--menu-item-bg-press`
    (focus and press now show the press fill), and a pill that is a
    `<button>` or link gets hover and press fills (`--pill-bg-hover`,
    `--pill-bg-press`);
  - `.is-disabled` joins the state classes for specimens.
- New `check` rule **`interaction-states`** (`warn`): a bare `:focus`
  selector (instead: `:focus-visible`), `outline` as the focus look on a
  `:focus-visible` rule (instead: the active fill), a `:hover` whose element
  has no `:focus-visible`, `:focus-within` or `:has(:focus-visible)` rule in
  the same file, and a `:hover` or `:active` that still lights a disabled
  control (the file styles it disabled, or it is a native `button`,
  `input`, `select` or `textarea`). `:focus:not(:focus-visible)` resets,
  `outline: none` and `var(--focus-ring)` pass.

## 0.4.0

- `audit` no longer claims more than it checks. Under the score, **Not
  checked** lists the rules tagged `eye` (in the base rules and the project's
  `DESIGN.md`): no tool sees them, so a 100 means 100 on what is measured.
  The HTML report says the same.
- New score part, **technique** (10 points): hacks with a better way, per
  rule block. `tokens` drops from 40 to 30 points to make room, so scores
  move a little.
- `check` has ten technique rules, all `warn`: `sibling-margin`,
  `cancel-margin`, `margin-math`, `abs-center`, `important-override`,
  `specificity-hack`, `viewport-vh`, `padding-ratio`, `float-layout` and
  `sr-only-copy`. Each hit says what to do instead. A **Hacks** section in
  `audit` lists them.
- `fix` rewrites the hacks the CSS alone settles: `100vh` → `100dvh`,
  `height: 0` and a percentage padding → `aspect-ratio`, and a sibling
  margin in a flex or grid container → `gap` on the container. Each is
  applied whole or not at all, before value fixes.
- `layout.gap` is now checked (`check: sibling-margin`) and says that
  `margin: auto` is placement. `layout.proximity` gives the header example.
  A new **Technique** section in `rules/DESIGN.md` holds one rule per check.
- The technique rules judge a whole block, so a block is exempt with
  `/* designrail-ignore: reason */` on its own inside it. An ignore with no
  reason still reports the hit.
- Foundation: `.sr-only` in base.

## 0.3.8

- Foundation: `.icon-btn` sizes its icon to the circle, 0.4 of it (18px in
  44px), so a smaller or larger icon button keeps its proportions. New knob
  `--icon-btn-icon`; `--icon-size` still overrides it.
- Foundation: a text glyph in an icon button (`×`, `+`, `‹`) no longer takes
  the browser's 13px button font. It is set in `--font-ui` at
  `--icon-btn-glyph` (1.25× the icon box), so its ink matches an svg's, and
  lifted by `--icon-btn-glyph-lift` (`0.08em`) to the middle of the circle.
  The lift is tuned for the default system font; a theme with its own
  `--font-ui` adjusts it (`0` for Arial or Times). An svg is not lifted.
- The sheet example, the specimens page and the README use an svg `×` for
  the close button, and `rules/DESIGN.md` says an icon scales with its circle
  and sits in its middle.

## 0.3.7

- `audit --html` ends the Health card with what the design values are made
  of and how many were not counted, as the terminal report does.
- Empty sections in the HTML report are one line (`Colours · none
  hard-coded`, `Repeated markup · none`).
- The publish workflow uses `actions/checkout` and `actions/setup-node` v7
  (Node 24). No changes to the foundation.

## 0.3.6

- `audit` lists up to three worst offenders under each health line that is
  below full score, most uses first, with where the first one is:
  `→ #3b82f6 ×6  styles/main.css:12`. The tokens line lists only values its
  score counts. The `--html` report shows them in the Health card. No changes
  to the foundation.

## 0.3.5

- `audit`'s health lines all read as problems out of a total, so 0 always
  means fine: `7 of 119 design values hard-coded`, `5 of 21 rules
  duplicated`. Colour counts say they are hard-coded colours.
- Under the bars, a line breaks the design values down by kind
  (`84 color + 35 space`) and says how many were not counted because they
  carry no design value (`0`, `auto`, `inherit`, `none`).
- Empty report sections are one line (`Colours · none hard-coded`).
- Foundation: `.input.is-focus` now gets the focus ring, as
  `:focus-visible` does.

## 0.3.4

- `audit`'s tokens score counts a declaration only when its value carries a
  design value of the property's kind: a literal, a `var()`, or for sizes any
  non-zero number (`22.5%`). `margin: 0 auto`, `text-decoration: underline`
  and `border: 1px solid` no longer count as hardcoded. No changes to the
  foundation.

## 0.3.3

- New `check` rule `redundant` (warn): a declaration that sets what the
  foundation already gives the same selector, value for value once `var()`s
  resolve (the part's own knobs first, then the project's `:root`) and `rem`
  folds to px. A rule that repeats it in every declaration is named once, to
  delete whole. Base rule `{parts.no-repeats · check: redundant}`. No changes
  to the foundation.

## 0.3.2

- README: the screenshot is now generated by `npm run screenshot` from
  `demo/theme.html`, so it can be re-checked and regenerated after kit
  changes. A test fails if the right-hand theme sets anything beyond
  `--surface`, `--text`, `--accent`, `--text-on-accent` and `--font-ui`.
  No changes to the foundation.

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
