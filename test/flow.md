# The whole flow on fixtures/messy

Use the library modules in `src/` from a small Node script. Build a model
with `buildModel(await loadProject(dir, { cache: false }))` from
`src/model.js` and `src/project.js`. Anything that writes files runs on a
copy of `fixtures/messy` in a fresh temporary directory, never on the repo.

## audit finds the planted problems

`audit(model)` from `src/audit.js` on `fixtures/messy`:

- one near-colour group is exactly `#3a82f7`, `#3b82f6` and `#3b83f6`
- no near-colour group contains both `#ffffff` and `#fafafa`
- a duplicate-block group contains `.panel` (with `.card`)
- the `button` role in `parts` has exactly the families `btn`, `cta` and
  `submit-button`
- an exact markup repeat labelled `div.card` spans 2 files
- the score is below 50

## extract names values by what they are and what they are for

`extract(model)` from `src/extract.js` on `fixtures/messy` gives primitives
`--blue-500: #3b82f6` and `--red-100: #fef2f2` (a pale tint is not a grey),
and semantic tokens `--surface: var(--white)`, `--text: var(--gray-925)`
(body text, not the white on buttons), `--text-on-accent: var(--white)`,
`--accent: var(--blue-500)` and `--font-size-body: var(--font-size-15)`.
`toCss(primitives, '/* p */')` contains `:root {`.

## extract, fix and check turn values into tokens

On a temporary copy of `fixtures/messy`:

1. Write `extract`'s primitives and semantic tokens with `toCss` to
   `tokens/primitives.css` and `tokens/semantic.css`.
2. Count `hardcoded` hits from `hits(model)` (`src/check.js`).
3. Apply `planFix(model).edits` with `applyFix(dir, edits)` (`src/fix.js`).

Then `applyFix` reports more than 90 rewrites; `styles/main.css` contains
`body { margin: 0; background: var(--surface); color: var(--text);`;
`src/components/Banner.tsx` contains `bg-[var(--surface-raised)]`;
`src/components/ProductCard.jsx` contains `marginTop: 'var(--space-12)'`;
and the `hardcoded` count afterwards is under a quarter of what it was.

After that, `ejectParts(model, ['button'])` from `src/kit.js` reports
`copied` as exactly `['ui/button.css']`, and `hits` reports nothing for any
file ending in `button.css` other than `duplicate-block`.

## init writes the config, the rules and the agent note

`init(dir, { agents: true })` from `src/init.js` on a temporary copy of
`fixtures/messy` returns a list that includes `DESIGN.md` and `CLAUDE.md`.
The written `CLAUDE.md` mentions `designrail/foundation.css` and tells the
reader to read both `rules/DESIGN.md` from the package and the project's
`DESIGN.md`, and `designrail.config.json` has `parts` set to `src/ui`. The
written `DESIGN.md` starts with the line
`Extends @rickycourtes/designrail/rules/DESIGN.md`, has a `## Project rules`
heading with no bullet under it, and holds no `{id · checks}` tag;
`package.json` exports `./rules/*`, and `rules/DESIGN.md` says a project can
turn a rule up, never down.
