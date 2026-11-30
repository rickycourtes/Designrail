# Release

## this version has its kit/changes.json entry

`kit/changes.json` has an entry whose `version` equals the `version` in
`package.json`, so `upgrade` can describe it. `package.json` has `name`
`@rickycourtes/designrail`, `license` `MIT`, `publishConfig.access` `public`
and no `publishConfig.registry`, so it publishes to the public npm registry.

## the CLI is executable once installed

Every path in `package.json`'s `bin` is tracked in git with mode `100755`
(`git ls-files -s <path>`), starts with `#!/usr/bin/env node`, and is listed
by `npm pack --dry-run --json` with `mode` 493 (`0755`), so a project's
`node_modules/.bin/designrail` runs without `node` in front of it.
