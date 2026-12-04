// designrail foundation: the behaviour the parts need, and nothing else.
//   import { start, toast } from '@rickycourtes/designrail/foundation.js';
//   start({ checks: import.meta.env.DEV });   // every part's behaviour, once
import { dropdowns } from './parts/dropdown.js';
import { tips } from './parts/tooltip.js';
import { scrollInsets, bleeds, links } from './parts/scroll.js';
import { copyCode } from './parts/code.js';
import { cardLinks } from './parts/grid.js';

export { dropdowns, tips, scrollInsets, bleeds, links, copyCode, cardLinks };
export { toast } from './parts/toast.js';

// start: dropdowns, tips, copy buttons and card links in one call. Each
// delegates from root, so parts rendered later (React, Vue, …) work too.
// Calling it again on the same root does nothing, so a React effect that runs
// twice (StrictMode) or a hot reload never doubles a listener.
// { checks: true } (dev only) also warns, once the page has loaded, about a
// scroll view with padding around it, anything wider than the screen, and a
// link drawn underlined or full-width.
const started = new WeakSet();
export function start({ root = document, checks = false } = {}) {
  if (started.has(root)) return;
  started.add(root);
  dropdowns(root);
  tips(root);
  copyCode(root);
  cardLinks(root);
  if (!checks) return;
  const run = () => { scrollInsets(root); bleeds(root); links(root); };
  if (document.readyState === 'complete') run();
  else addEventListener('load', run, { once: true });
}
