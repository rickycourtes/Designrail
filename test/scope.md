# Which tokens are the foundation's and which are the project's

Each test builds a throwaway project as in `test/foundation.md` (a fresh
temporary directory, `package.json` declaring the foundation, a symlink at
`node_modules/@rickycourtes/designrail` pointing at this repo) and writes the
files listed. Build the model with
`buildModel(await loadProject(dir, { cache: false }))`.

## the foundation's scales have no holes a site has to fill

Read `kit/tokens.css`. It defines `--space-20`, `--space-40` and `--space-64`;
`--radius-4`, `--radius-6` and `--radius-12`; `--font-size-14`, `--font-size-16`,
`--font-size-18`, `--font-size-32` and `--font-size-48`, each equal to the px its
name says. `--font-size-heading` is `var(--font-size-32)` and
`--font-size-display` is `var(--font-size-48)`, and both names are in `CONTRACT`
(`src/contract.js`) with derivations `32px` and `48px`.

## scopeOf gives every token one verdict

With `tokens/primitives.css`:

```css
:root {
  --space-20: 20px;
  --space-16: 16px;
  --space-17: 18px;
  --space-9: 9px;
  --radius-8: 10px;
  --ink-950: #111111;
  --nav-gap: 20px;
}
```

and `tokens/semantic.css` setting `--surface: #fff; --text: var(--ink-950);
--accent: #e11d48; --text-on-accent: #fff; --font-ui: Inter, sans-serif;
--radius-card: var(--radius-8);`, `scopeOf(model)` (`src/scope.js`) maps names to
verdicts as follows:

- `--space-20` is `redundant` (the foundation defines it, 20px: the kit has the
  step by now)
- `--space-16` is `redundant`
- `--space-17` is `misnamed` (it promises 17px and gives 18px)
- `--space-9` is `gap` (a step on the scale, not in the foundation)
- `--radius-8` is `shadows` (the foundation's is 8px, this one 10px)
- `--ink-950` and `--nav-gap` are `custom`; `--ink-950` has kind `palette`
- `--surface`, `--text`, `--accent`, `--text-on-accent`, `--font-ui` and
  `--radius-card` are `theme`

## check reports the three kinds that should move, and only those

With the same project and a stylesheet `src/app.css` that reads `--nav-gap`,
`hits(model)` has a `token-scope` hit for each of `--space-20`, `--space-16`,
`--space-17`, `--space-9` and `--radius-8`, every one at level `error`, and none
for `--ink-950`, `--nav-gap` or the theme tokens. The `--space-9` hit's `msg`
mentions `gap` and `--nav-gap` (the role-token way out); the `--space-20` hit's
`msg` says to delete it.

A project with no foundation installed gets no `token-scope` hit at all.

## scope --write deletes only what the foundation already holds

On a copy of that project in a fresh `mktemp -d` directory,
`node bin/designrail.js scope <copy> --no-cache` prints the verdict groups and
exits 0 without touching a file. With `--write`, `tokens/primitives.css` no
longer contains `--space-20` or `--space-16`, still contains `--space-9`,
`--space-17`, `--radius-8`, `--ink-950` and `--nav-gap`, and every other line
is byte-for-byte as it was. A `--space-20: 20px; --space-40: 40px;` pair on one
line is not touched and is named as kept.

## the project's own steps become redundant after the foundation adds them

Using the fixture check in `fixtures/foundation`: `node bin/designrail.js scope
fixtures/foundation --no-cache --json` exits 0 and its `tokens` array has no
entry with verdict `redundant`, `shadows` or `misnamed`.

## code colours are contract roles with a light and a dark value

`kit/tokens.css` defines `--code-bg` as `var(--surface-sunken)`, `--code-cmd` as
`#2563eb` and `--code-arg` as `#15803d`, and both dark blocks (the
`data-theme='dark'` one and the `prefers-color-scheme` one) set `--code-cmd` to
`#7aa2f7` and `--code-arg` to `#9ece6a`. All three names are in `CONTRACT`
(`src/contract.js`) and in the README's token contract table. With a theme that
sets none of them, `hits(model)` has no `unresolved` hit for them.
