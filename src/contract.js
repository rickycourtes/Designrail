// The semantic vocabulary: what `extract` names a project's values and what
// every kit part reads. A project that defines these can take any part as is.
// `derive` is the fallback when a project has no value of its own for one.

export const CONTRACT = [
  // colour: surfaces and fills
  { name: '--surface', group: 'colour', role: 'bg', about: 'The page and the plainest box.' },
  { name: '--surface-raised', group: 'colour', role: 'bg', about: 'A card, menu or sheet over the page.', derive: 'var(--surface)' },
  { name: '--surface-sunken', group: 'colour', role: 'bg', about: 'A well: code, a tray, an inset field.', derive: 'color-mix(in oklab, var(--surface), var(--text) 4%)' },
  { name: '--surface-scrim', group: 'colour', role: 'bg', about: 'Dims the page behind a dialog.', derive: 'color-mix(in srgb, #000 45%, transparent)' },
  { name: '--fill', group: 'colour', role: 'bg', about: 'A control at rest: one shade off what it sits on.', derive: 'color-mix(in srgb, var(--text) 6%, transparent)' },
  { name: '--fill-hover', group: 'colour', role: 'bg', about: 'The next shade, under the pointer.', derive: 'color-mix(in srgb, var(--text) 12%, transparent)' },
  { name: '--fill-press', group: 'colour', role: 'bg', about: 'Pressed or selected.', derive: 'color-mix(in srgb, var(--text) 18%, transparent)' },
  // colour: text
  { name: '--text', group: 'colour', role: 'text', about: 'Body text.' },
  { name: '--text-muted', group: 'colour', role: 'text', about: 'Secondary text: hints, meta.', derive: 'color-mix(in oklab, var(--text) 70%, var(--surface))' },
  { name: '--text-faint', group: 'colour', role: 'text', about: 'Placeholders and disabled.', derive: 'color-mix(in oklab, var(--text) 45%, var(--surface))' },
  { name: '--text-on-accent', group: 'colour', role: 'text', about: 'Text on an accent fill.' },
  // colour: lines and states
  { name: '--border', group: 'colour', role: 'border', about: 'A quiet rim or divider.', derive: 'color-mix(in oklab, var(--text) 13%, var(--surface))' },
  { name: '--border-strong', group: 'colour', role: 'border', about: 'A field rim, a rim that must read.', derive: 'color-mix(in oklab, var(--text) 25%, var(--surface))' },
  { name: '--accent', group: 'colour', role: 'any', about: 'The one accent: go, selected, primary.' },
  { name: '--accent-hover', group: 'colour', role: 'any', about: 'The accent under the pointer.', derive: 'color-mix(in oklab, var(--accent), var(--text) 14%)' },
  { name: '--danger', group: 'colour', role: 'any', about: 'Something went wrong or will be lost.', derive: '#dc2626' },
  { name: '--success', group: 'colour', role: 'any', about: 'Something worked.', derive: '#16a34a' },
  { name: '--warning', group: 'colour', role: 'any', about: 'Careful.', derive: '#d97706' },
  { name: '--focus', group: 'colour', role: 'any', about: 'The colour of an opt-in focus ring.', derive: 'var(--accent)' },
  { name: '--focus-ring', group: 'colour', role: 'border', about: 'An opt-in focus outline (`none` by default: focus shows the control\'s pressed look).', derive: 'none' },
  { name: '--focus-glow', group: 'colour', role: 'any', about: 'A focus glow, as a box-shadow (`none` by default).', derive: 'none' },
  { name: '--code-bg', group: 'colour', role: 'bg', about: 'A code block\'s well.', derive: 'var(--surface-sunken)' },
  { name: '--code-cmd', group: 'colour', role: 'text', about: 'A command or keyword in code.', derive: '#2563eb' },
  { name: '--code-arg', group: 'colour', role: 'text', about: 'A value or argument in code.', derive: '#15803d' },
  // type
  { name: '--font-ui', group: 'type', about: 'Every label and paragraph.', derive: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  { name: '--font-display', group: 'type', about: 'Headings.', derive: 'var(--font-ui)' },
  { name: '--font-mono', group: 'type', about: 'Code.', derive: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace" },
  { name: '--font-size-small', group: 'type', about: 'Hints, captions, pills.', derive: '13px' },
  { name: '--font-size-body', group: 'type', about: 'Body and controls.', derive: '15px' },
  { name: '--font-size-title', group: 'type', about: 'A card or sheet title.', derive: '20px' },
  { name: '--font-size-heading', group: 'type', about: 'A page or section heading.', derive: '32px' },
  { name: '--font-size-display', group: 'type', about: 'A hero line, bigger than a heading.', derive: '48px' },
  { name: '--font-size-prose', group: 'type', about: 'Reading text: an article or a story.', derive: '16px' },
  { name: '--weight-strong', group: 'type', about: 'Labels on buttons, titles.', derive: '600' },
  // shape
  { name: '--radius-control', group: 'shape', about: 'Buttons and fields.', derive: '8px' },
  { name: '--radius-card', group: 'shape', about: 'Cards, menus, sheets. Inner radius = this − padding.', derive: '12px' },
  { name: '--radius-full', group: 'shape', about: 'Pills and round buttons.', derive: '999px' },
  { name: '--radius-icon', group: 'shape', about: 'An app icon\'s squircle.', derive: '22.5%' },
  { name: '--control-h', group: 'shape', about: 'Every control’s height; 44px is a whole fingertip.', derive: '44px' },
  { name: '--shadow-raised', group: 'shape', about: 'A card off the page.', derive: '0 1px 2px rgb(0 0 0 / 0.08), 0 2px 8px rgb(0 0 0 / 0.06)' },
  { name: '--shadow-overlay', group: 'shape', about: 'A menu, toast or dialog over everything.', derive: '0 8px 32px rgb(0 0 0 / 0.18)' },
  // motion
  { name: '--duration-fast', group: 'motion', about: 'Hover and press.', derive: '120ms' },
  { name: '--duration-base', group: 'motion', about: 'Open and close.', derive: '220ms' },
  { name: '--ease-out', group: 'motion', about: 'Things arriving.', derive: 'cubic-bezier(0.2, 0, 0, 1)' },
];

// The spacing steps every part uses directly (a step on the grid says all a gap needs).
export const KIT_SPACE = [4, 6, 8, 12, 16, 24];

// What a semantic name is for, from its name, so `fix` can pick the token
// whose job matches the property it is replacing in.
export function roleOfName(name) {
  if (/surface|(^|-)bg|background|fill|scrim|canvas|panel/.test(name)) return 'bg';
  if (/text|(^|-)fg|ink|foreground|copy|label/.test(name)) return 'text';
  if (/border|rim|line|divider|outline|stroke|hairline/.test(name)) return 'border';
  return 'any';
}

export function roleOfProp(prop) {
  if (/^background/.test(prop)) return 'bg';
  if (prop === 'color' || prop === 'caret-color' || prop.startsWith('text-decoration')) return 'text';
  if (/^(border|outline|column-rule)/.test(prop)) return 'border';
  if (prop === 'fill' || prop === 'stroke') return 'text';
  return 'any';
}
