// scrollInsets: nothing pads around a scroll view ({layout.scroll-inset}).
// Walks the live page and returns every scroll view whose content is cut short
// of the edge it is seen against: padding on any box between it and its own
// scroll parent (the page, at the top) on the side it scrolls toward, or a
// margin of its own on that side. `designrail check` sees what CSS alone
// settles; this sees the page as built, wherever the padding comes from.
//   import { scrollInsets } from '@rickycourtes/designrail/foundation.js';
//   scrollInsets();            // warns once per scroll view in the console
//   scrollInsets(el, { warn: false }); // → [{ el, axis, side, by, px }]
const SCROLLS = /^(auto|scroll|overlay)$/;
const SIDES = { x: ['left', 'right'], y: ['top', 'bottom'] };

const axesOf = (s) => ['x', 'y'].filter((a) => SCROLLS.test(s[`overflow${a.toUpperCase()}`]));
// The axes a box really scrolls on. overflow-x: auto alone computes
// overflow-y to auto as well, so when both compute scrollable only the axes
// that overflow now count.
function scrollAxes(el, s) {
  const axes = axesOf(s);
  if (axes.length < 2) return axes;
  return axes.filter((a) => (a === 'x' ? el.scrollWidth > el.clientWidth : el.scrollHeight > el.clientHeight));
}
const label = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].map((c) => `.${c}`).join('');

export function scrollInsets(root = document, { warn = true } = {}) {
  const out = [];
  const top = root.documentElement ?? root;
  for (const el of top.querySelectorAll('*')) {
    const s = getComputedStyle(el);
    const axes = scrollAxes(el, s);
    if (!axes.length || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || s.display === 'none') continue;
    // A box out of flow (fixed, absolute, a modal dialog, a popover) is not inset by its parents.
    if (/^(fixed|absolute)$/.test(s.position) || el.matches(':modal, :popover-open')) continue;
    for (const axis of axes) for (const side of SIDES[axis]) {
      const own = parseFloat(s[`margin${side[0].toUpperCase()}${side.slice(1)}`]);
      if (own > 0 && !isAuto(el, side)) out.push({ el, axis, side, by: el, px: own, what: 'margin' });
      // Every box up to the scroll parent: the page itself counts (html, body).
      for (let p = el.parentElement; p; p = p.parentElement) {
        const ps = getComputedStyle(p);
        const pad = parseFloat(ps[`padding${side[0].toUpperCase()}${side.slice(1)}`]);
        if (pad > 0) { out.push({ el, axis, side, by: p, px: pad, what: 'padding' }); break; }
        if (scrollAxes(p, ps).includes(axis) && p !== top && p !== document.body) break;
      }
    }
  }
  if (warn) for (const [el, hits] of group(out)) {
    console.warn(`designrail scroll-inset: ${label(el)} scrolls but its content is cut short: ${hits.map((h) => `${h.px}px ${h.what} ${h.side} on ${h.by === el ? 'itself' : label(h.by)}`).join(', ')}. Let it reach those edges and pad its content itself (.scroll, --inset; in a .page, .bleed passes the columns down).`, el);
  }
  return out;
}
// margin: auto (centring) is placement, not space around it: equal side
// margins that fill exactly what the parent's content box leaves over.
function isAuto(el, side) {
  if (side === 'top' || side === 'bottom' || !el.parentElement) return false;
  const s = getComputedStyle(el), ps = getComputedStyle(el.parentElement);
  const inner = el.parentElement.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
  const l = parseFloat(s.marginLeft), r = parseFloat(s.marginRight);
  return Math.abs(l - r) < 1 && Math.abs(inner - el.offsetWidth - l - r) < 2;
}
function group(list) {
  const m = new Map();
  for (const h of list) (m.get(h.el) ?? m.set(h.el, []).get(h.el)).push(h);
  return m;
}

// bleeds: nothing pushes the page wider than the screen ({layout.no-bleed}).
// Returns the outermost boxes that reach past the left or right edge of the
// viewport without a scroll view (or other clipping box) around them to hold
// them, so the page itself scrolls sideways. Content inside a scroll view is
// fine: that is what the scroll view is for.
//   import { bleeds } from '@rickycourtes/designrail/foundation.js';
//   bleeds();                    // warns in the console
//   bleeds(document, { warn: false }); // → [{ el, left, right, by }]
export function bleeds(root = document, { warn = true } = {}) {
  const doc = (root.documentElement ?? root).ownerDocument ?? document;
  const vw = doc.documentElement.clientWidth;
  const out = [], seen = new Set();
  const clipped = (el) => {
    for (let p = el.parentElement; p && p !== doc.body && p !== doc.documentElement; p = p.parentElement) {
      if (getComputedStyle(p).overflowX !== 'visible' || /paint|strict|content/.test(getComputedStyle(p).contain)) return true;
    }
    return false;
  };
  for (const el of (root.documentElement ?? root).querySelectorAll('body *')) {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.position === 'fixed' || el.matches(':modal, :popover-open')) continue;
    const b = el.getBoundingClientRect();
    if (!b.width || (b.right <= vw + 0.5 && b.left >= -0.5)) continue;
    if (clipped(el)) continue;
    // Only the outermost: a child of a box already reported is the same bleed.
    if ([...seen].some((x) => x.contains(el))) continue;
    seen.add(el);
    out.push({ el, left: Math.round(b.left), right: Math.round(b.right), by: Math.round(Math.max(b.right - vw, -b.left)) });
  }
  if (warn) for (const h of out) console.warn(`designrail no-bleed: ${label(h.el)} reaches ${h.by}px past the screen's edge (${h.left}→${h.right} on a ${vw}px page), so the page scrolls sideways. Cap what sets its size (a grid track: minmax(min(X, 100%), 1fr); a width: 100%, not 100vw), or put it in a scroll view (.scroll).`, h.el);
  return out;
}

// links: a text link is words in a line ({parts.link-underline},
// {parts.link-inline}). Returns every a[href] drawn underlined (a part
// drawn as a link too), and every one that is no part and is laid out as a
// box as wide as its container.
//   links();                    // warns once per link in the console
//   links(el, { warn: false }); // → [{ el, why: 'underline' | 'full-width' }]
const LINK_PARTS = '.btn, .icon-btn, .menu-item, .pill, .card';
export function links(root = document, { warn = true } = {}) {
  const out = [];
  for (const el of (root.documentElement ?? root).querySelectorAll('a[href]')) {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.display === 'contents') continue;
    if (/underline/.test(s.textDecorationLine)) out.push({ el, why: 'underline' });
    if (!el.matches(LINK_PARTS) && !s.display.startsWith('inline') && el.parentElement) {
      const ps = getComputedStyle(el.parentElement);
      const inner = el.parentElement.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
      const range = document.createRange();
      range.selectNodeContents(el);
      const words = range.getBoundingClientRect().width;
      if (inner > 0 && el.getBoundingClientRect().width >= inner - 1 && words < inner - 1) out.push({ el, why: 'full-width' });
    }
  }
  if (warn) for (const h of out) console.warn(h.why === 'underline'
    ? `designrail link-underline: ${label(h.el)} is underlined; a link never is. Drop its text-decoration: its hover is its chip.`
    : `designrail link-inline: ${label(h.el)} is a full-width bar; a link is as wide as its words. Leave it inline (or width: fit-content), or make the row a part (.btn, .menu-item, a .card).`, h.el);
  return out;
}
