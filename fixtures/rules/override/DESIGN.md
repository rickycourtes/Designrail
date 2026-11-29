Extends @rickycourtes/designrail/rules/DESIGN.md

# Design rules

designrail's base rules (`node_modules/@rickycourtes/designrail/rules/DESIGN.md`)
hold for this project as written. This file only adds to them: a rule here
says something the base doesn't, and never reuses a base `{id}`
(`designrail check` fails that: rules-override). End each bullet with a tag
`{id · checks}` as the base does: `check`, `audit` or `eye`.

## Project rules

- **The map glows at night.** Markers read `--glow`, never a shadow of their own. {app.glow · eye}
- **An unused token may stay** while a feature is half built. {tokens.used · eye}
