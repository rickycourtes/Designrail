# init --starter

`designrail init --starter` wires the foundation into an app's own entry
(`src/starter.js`). Each test builds its app by hand in a fresh directory from
`mktemp -d`: a `package.json` that lists `@rickycourtes/designrail` under
`devDependencies`, and `node_modules/@rickycourtes/designrail` as a symlink to
this repo. Run `node bin/designrail.js init <dir> --starter --no-cache`.

## a Vite React app

The app is Vite's React template, cut down: `vite` in `devDependencies`,
`src/main.jsx` importing `react`, `react-dom/client`, `./index.css` and
`./App.jsx` and rendering `<App />` in `<StrictMode>`, and `src/index.css`
setting `color` and `background-color` on `:root`.

### wires the existing entry, not a new one

After the run, `src/main.jsx` starts with
`import '@rickycourtes/designrail/foundation.css';`, then
`import './styles/theme.css';`, then an import of `start` from
`@rickycourtes/designrail/foundation.js`, then
`start({ checks: import.meta.env.DEV });`, and still holds every line it had
before, in the same order. No `src/app.js`, `src/app.css` or other new entry
exists. `src/styles/theme.css` exists, and every declaration in it sits
inside a comment. `designrail.config.json` has `tokens` set to exactly
`["src/styles/theme.css"]`.

### says the template's CSS still wins

The output has a line starting `note` that names `src/index.css` and says it
wins over the foundation.

### adds nothing check fails

`node bin/designrail.js check <dir> --no-cache` reports no hit at all in
`src/main.jsx`, and no `hardcoded`, `unresolved` or `token-scope` hit in
`src/styles/theme.css`. Every error it reports is in `src/index.css` (the
template's own colours); with `src/index.css` emptied, `check` exits 0.

### a second run changes nothing

Running the same command again leaves `src/main.jsx` byte-for-byte as the
first run left it (the foundation is imported once), and the output says it
already loads the foundation.

## a Next.js app router app

`package.json` lists `next` and `react`; `app/layout.tsx` imports
`./globals.css` and returns `<html lang="en"><body className="x">{children}</body></html>`.
There is no `src/`.

### renders a client component inside body

`app/designrail-start.tsx` exists, starts with `'use client'`, and calls
`start` with `checks: process.env.NODE_ENV !== 'production'` inside a
`useEffect`. `app/layout.tsx` imports
`@rickycourtes/designrail/foundation.css`, `../styles/theme.css` and
`DesignrailStart` from `./designrail-start`, and renders `<DesignrailStart />`
right after the `<body className="x">` opening tag. It still imports
`./globals.css`.

## no entry

A directory with only `package.json` and `index.css`.

### prints the lines instead of guessing

The run exits 0, writes no `.js`, `.jsx`, `.ts` or `.tsx` file, and prints the
foundation's CSS import, the theme import and a `start(` call for the reader
to add themselves.

## foundation not installed

A directory with `src/main.js` and a `package.json` that doesn't list the
package, and no `node_modules`.

### refuses

The run exits 2 with an error telling the reader to
`npm i -D @rickycourtes/designrail`, and `src/main.js` is unchanged.

## start()

### is safe to call twice

`kit/foundation.js` exports `start`, and `kit/foundation.d.ts` declares it
taking an optional `{ root, checks }`. On a page (playwright-core) loading
`kit/foundation.js` that calls `start()` twice and only then adds a
`.dropdown` (a button with `aria-haspopup` and a hidden `.menu` holding a
`.menu-item`), one click on the button leaves the menu shown and the button's
`aria-expanded` `"true"`.
