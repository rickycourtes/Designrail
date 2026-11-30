# Design rules

The base rules: how every project on designrail builds its UI. A project's
own `DESIGN.md` extends this file (`@rickycourtes/designrail/rules/DESIGN.md`)
with rules of its own, and never reuses an `{id}` from here
(`designrail check`: rules-override). Every bullet ends with a tag
`{id · checks}`: `check` means `designrail check` fails a change that breaks
it, `audit` means `designrail audit` reports it, `eye` means a person or an
agent has to look. A project can turn a rule up, never down: in
`designrail.config.json` → `rules` a level may rise from `warn` to `error`,
and `check` and `audit` refuse a config that lowers one.

## Tokens

- **Read semantic tokens, never a literal.** Outside the token files no
  colour, spacing, radius, font size, family or shadow is typed by hand: use
  `var(--surface)`, `var(--space-12)`, `var(--radius-control)`. A value with
  no token yet goes into the token files first. `designrail fix` rewrites the
  ones that already have a token. {tokens.no-hardcoded · check: hardcoded}
- **Primitives are for token files.** `--gray-100` is what a colour is;
  `--surface-raised` is what it is for. Parts read the second kind, so a theme
  only re-points the semantic layer. The `--space-*`, `--radius-*` and
  `--font-size-*` steps are the exception: a step says all a gap needs.
  {tokens.semantic-only · check: primitive-direct}
- **Every var() resolves.** A token read anywhere is defined in a token file,
  or listed in `runtimeTokens` when JS sets it. {tokens.resolves · check: unresolved}
- **A token nobody reads goes.** {tokens.used · check: unused}
- **One accent.** `--accent` is go, selected and primary; nothing else is
  coloured except a state (`--danger`, `--success`, `--warning`). {tokens.one-accent · eye}
- **Spacing sits on the grid.** Every gap and pad is a step of the scale
  (4px grid by default). {tokens.grid · audit}

## Parts

- **Use the part we have; never draw it again.** Before anything new, find
  the part in `ui/` (or `designrail specimens`) and use it as it is, variant
  and all. A new look is a variant in the part's own file, never a restyle
  where it is used. When no part fits, add the part, never a one-off.
  {parts.reuse · audit: parts, markup}
- **Build on the foundation; restyle with knobs.** Parts come from
  `@rickycourtes/designrail/foundation.css`. A project look for one is a variant class that
  sets its knobs (`.btn.ink { --btn-bg: … }`), never `.btn { background: … }`
  where it is used: that freezes the part against foundation updates. Placing
  it (margin, grid, width) is fine. Eject a part only to own it for good.
  {parts.knobs · check: part-restyle}
- **The theme sets the core.** `--surface`, `--text`, `--accent`,
  `--text-on-accent` and `--font-ui` are the project's own; the rest derive.
  {tokens.core · check: contract}
- **No copy-pasted rule blocks.** Two selectors with the same declarations
  are one class. {parts.no-duplicates · check: duplicate-block}
- **Don't restate the foundation.** A declaration that sets what the
  foundation already gives the same selector does nothing; delete it, so the
  foundation's next value reaches you. {parts.no-repeats · check: redundant}
- **A button is a choice, not a word on a surface.** It has a shape (fill,
  rim or tint) and a label that names its result. `.btn.quiet` is the third
  choice, beside a default or primary, never alone. {parts.buttons · eye}
- **An icon button is a 1:1 circle**, clear at rest, with an `aria-label`.
  Its icon scales with the circle, not with the text around it: an 18px
  icon in a 44px circle (0.4), a text glyph like `×` at the same ink.
  The icon sits in the optical middle of the circle. Prefer an svg: a
  glyph's ink sits where its font puts it, so a theme with its own
  `--font-ui` tunes `--icon-btn-glyph-lift` until `×` is centred.
  {parts.icon-button · eye}
- An icon-only control is named by its `aria-label`, and `tips()` shows that
  name as its tooltip. Never a `title` for it, never a tooltip that says
  more than the name: phones never see it. {parts.tooltip · eye}
- **Every interactive element has five states**: default; `:hover`;
  `:focus-visible` (keyboard only, never bare `:focus`), drawn as its active
  fill, never an outline or a ring hugging it: a button's press fill inside
  its padding, a text link's chip (a fill padded wider than tall, slightly
  rounded, that takes no room); `:active`, which stays while the element is
  current or on (`aria-current`, `aria-pressed`, `aria-expanded`,
  `aria-selected`, `aria-checked`); and disabled (`:disabled`,
  `aria-disabled="true"`), with no hover or active change. An aria-disabled
  control stays focusable, so it keeps its focus look.
  {parts.states · check: interaction-states}

## Layout

- **Siblings get a gap from their container**, never a margin of their own
  (`.stack`, `.row`, `.actions`). Spacing that differs inside one row means
  two groups: wrap each and let the row's gap sit between them. `margin: auto`
  to push items apart is placement, not spacing. {layout.gap · check: sibling-margin}
- **Space is proximity.** Inside a group is tighter than between groups,
  which is tighter than the box's padding: page links and icon buttons in one
  header are two groups, not one list. {layout.proximity · eye}
- **A filled box pads every side, ends equal.** Text never sits closer to a
  side than to the top. A label control's side pad is twice its top pad.
  {layout.padding · eye}
- **Concentric corners.** A box inside a box: inner radius = outer radius −
  padding. {layout.concentric · eye}
- **Touch targets are 44px** (`--control-h`), small buttons included (their
  hit area). {layout.targets · eye}

## Technique

A hack works around something the platform now does directly. Use the
direct way. An exception says why in a `/* designrail-ignore: reason */`
on its own in the block; without a reason it doesn't count.

- **A bigger hit area comes from the target**, not from padding cancelled by
  a negative margin: a `::before` with a negative inset, or a 44px target.
  {technique.hit-area · check: cancel-margin}
- **No margin works out a difference of tokens** to undo another rule; fix
  the rule it undoes. {technique.no-undo · check: margin-math}
- **Centre with grid** (`display: grid; place-items: center`), not with
  `position`, `50%` and `translate(-50%)`. {technique.centre · check: abs-center}
- **No `!important` against a part**: set its knobs on a variant. Reduced
  motion is the exception. {technique.no-important · check: important-override}
- **No selector repeated to win** (`.x.x`, `:not(#id)`): use `@layer` or a
  variant. {technique.specificity · check: specificity-hack}
- **A full-screen height is `100dvh`**; `100vh` runs under the browser bar on
  phones (as a fallback before `100dvh` it is fine). {technique.viewport · check: viewport-vh}
- **A ratio is `aspect-ratio`**, not `height: 0` and a percentage padding.
  {technique.aspect-ratio · check: padding-ratio}
- **Lay out with flex or grid.** A float is for wrapping text around an
  image; a clearfix means floats are doing layout. {technique.no-floats · check: float-layout}
- **Hide text for screen readers with `.sr-only`**, not a copy of the recipe.
  {technique.sr-only · check: sr-only-copy}

## Type and motion

- **Sentence case labels, no tracked-out capitals.** {type.case · check: tracked-caps}
- **Motion uses the duration and easing tokens**, and stops under
  `prefers-reduced-motion`. {motion.tokens · eye}
