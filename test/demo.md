# The README screenshot

`assets/screenshot.webp` is generated from `demo/theme.html` by
`npm run screenshot`. It shows `demo/panel.html` twice: the left one as is,
the right one with the theme in `<style id="five-tokens">` switched on.

## the five-token theme sets exactly five tokens

In `demo/panel.html`, the `<style id="five-tokens">` element holds exactly one
rule, its selector is `:root`, and it declares exactly these custom
properties, each once, and no other property: `--surface`, `--text`,
`--accent`, `--text-on-accent`, `--font-ui`. They are the core tokens:
each is also declared in `kit/tokens.css`.

## nothing else in the demo styles the parts

The other `<style>` element in `demo/panel.html` sets no colour, background,
font, border or shadow, and no custom property; it only lays out (padding,
`justify-content`, `max-width`). Neither `demo/panel.html` nor
`demo/theme.html` has a `style` attribute on any element inside the panel
except `animation:none`. `demo/panel.html` links `../kit/foundation.css`.

## the demo is not published

`package.json` `files` does not include `demo`, `scripts` or `assets`, and
`scripts.screenshot` is `node scripts/screenshot.js`.
