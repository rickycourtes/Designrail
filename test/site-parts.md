# The parts a site would otherwise write itself

## the header, text, code, footer and grid parts are in the foundation

`kit/foundation.css` imports `parts/nav.css`, `parts/icon.css`, `parts/code.css`,
`parts/foot.css`, `parts/text.css` and `parts/grid.css`, each of which exists and
holds only rules inside `@layer designrail.parts`. `PARTS` (`src/kit.js`) has
`nav`, `icon`, `code`, `foot`, `text` and `grid`, and `node bin/designrail.js kit
--no-cache` lists all six with a one-line description each. The README has a
`### nav`, `### icon`, `### code`, `### foot`, `### text` and `### grid` heading
under "The kit".

## the classes a site uses are defined, and their JS is exported

`foundationClasses` (`src/check.js`) on the installed foundation includes `nav`,
`brand`, `nav-icon`, `app-icon`, `codeblock`, `foot`, `theme-toggle`, `display`,
`lede`, `meta`, `prose`, `article`, `plain`, `details`, `timeline`, `notice`,
`form`, `grid`, `media` and `pill-row`. `kit/foundation.js` exports
`copyCode` and `cardLinks`, and `kit/foundation.d.ts` declares both.

## the page carries its own top and bottom space

`kit/parts/base.css` gives `.page > :first-child` a `padding-top` of the top
safe-area inset plus `--page-pad-top` (default `0px`), and `.page > :last-child` a
`padding-bottom` of the bottom inset plus `--page-pad-bottom` (default `0px`).
`:root` sets `color-scheme: light dark`, and `data-theme='light'` and `'dark'`
each set their own.

## the new contract roles and the stricter scope rule

`--radius-icon` (22.5%) and `--font-size-prose` (16px) are in `CONTRACT` and in the
README's token contract table. `DEFAULT_CONFIG.rules['token-scope']`
(`src/project.js`) is `error`, and the README's `token-scope` row says `error`.
