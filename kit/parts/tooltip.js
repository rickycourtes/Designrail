// tooltip: one shared tip for every control that names itself.
// Call once: tips(); it delegates, so controls added later get one too.
//   .icon-btn[aria-label]  shows its aria-label
//   [data-tip="Text"]      shows Text; an empty data-tip shows the aria-label
//   [title]                is taken over: the title moves to data-tip (and to
//                          aria-label when it was the only name), so the
//                          browser's own tooltip never shows
//   data-tip="off"         no tip
//   data-tip-side          bottom (default), top, left or right: the side it
//                          prefers; it moves only when that side has no room
// Shown on mouse hover and keyboard focus, never on touch. Escape, a press
// or leaving hides it. Pass { titles: false } to leave titles alone.
//
// Placement, in order:
//   1. Measure from the control's drawn box: its rect grown by --tip-outset,
//      for a hover chip or ring drawn outside it. A link that wraps uses the
//      line under the pointer (or its first line, on focus).
//   2. The visible area is the visual viewport (pinch zoom, the on-screen
//      keyboard, no scrollbar) less --tip-edge and the safe-area insets,
//      narrowed to the page column (or the nearest [data-tip-bound]), so the
//      tip lines up with the page's text and keeps out of its gutters.
//   3. Try the preferred side, then the opposite, then the two across; while
//      it is up, the side it is on wins as long as it still fits (no flicker).
//      Each side gets the tip at its own width, wrapped narrower to the room
//      that side has (never under 96px, where words break letter by letter).
//   4. Nothing fits: try each side again as wide as it allows (a long
//      description gets fewer, longer lines), then take the side with the
//      most room and cut the tip to it. Only a control that fills the whole
//      screen leaves no free side; then the tip covers part of it.
//   5. Along the side, centre on the control; when that won't fit, line an
//      edge up with the control's same edge; only then slide to stay inside.
// It follows the control through scrolling, resizing and zoom, and hides
// once the control is out of sight or gone.
const seen = new WeakSet();
const OPPOSITE = { bottom: 'top', top: 'bottom', left: 'right', right: 'left' };
const ACROSS = { bottom: ['right', 'left'], top: ['right', 'left'], left: ['bottom', 'top'], right: ['bottom', 'top'] };

export function tips(root = document, { titles = true } = {}) {
  if (seen.has(root)) return;
  seen.add(root);
  const on = ':not([data-tip="off"])';
  const SELECT = [`[data-tip]${on}`, `.icon-btn[aria-label]${on}`, ...(titles ? [`[title]${on}`] : [])].join(', ');
  let tip = null, current = null, side = null, timer = 0, cool = 0, frame = 0, leaving = 0, warm = false, pointer = null;
  const watch = new ResizeObserver(() => reflow());
  // A removed control reports no resize; while a tip is up, watch for it going.
  const gone = new MutationObserver(() => { if (current && !current.isConnected) hide(); });

  const el = () => {
    if (tip?.isConnected) return tip;
    tip = document.createElement('div');
    tip.className = 'tip';
    tip.setAttribute('popover', 'manual');
    tip.setAttribute('aria-hidden', 'true');
    document.body.append(tip);
    return tip;
  };
  // A length or a time from a custom property: 6px, 0.4s, 400ms. A custom
  // property keeps calc(), max() and env() as text, so anything but a plain
  // number is resolved on a hidden probe.
  let probe = null;
  const num = (style, name, fallback = 0) => {
    const v = style.getPropertyValue(name).trim();
    if (!v) return fallback;
    if (/^-?[\d.]+(px)?$/.test(v)) return parseFloat(v);
    if (/^[\d.]+m?s$/.test(v)) return parseFloat(v) * (v.endsWith('ms') ? 1 : 1000);
    if (!probe?.isConnected) {
      probe = document.createElement('div');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;width:0;height:0';
      document.body.append(probe);
    }
    probe.style.marginLeft = v;
    const n = parseFloat(getComputedStyle(probe).marginLeft);
    probe.style.marginLeft = '';
    return Number.isNaN(n) ? fallback : n;
  };

  // A title becomes a tip; the element keeps the name the title gave it.
  const adopt = (host) => {
    const t = host.getAttribute('title');
    if (t == null || host instanceof SVGElement) return;
    host.removeAttribute('title');
    if (!t.trim()) return;
    if (!host.hasAttribute('data-tip')) host.setAttribute('data-tip', t);
    const name = host.getAttribute('aria-label') || host.textContent.trim() || host.querySelector('img[alt]')?.alt;
    if (!name && !host.hasAttribute('aria-labelledby')) host.setAttribute('aria-label', t);
    else if (name !== t && !host.hasAttribute('aria-description')) host.setAttribute('aria-description', t);
  };
  const host = (target) => {
    const h = target?.closest?.(SELECT);
    if (h && titles) adopt(h);
    return h && (h.getAttribute('data-tip') || h.getAttribute('aria-label')) ? h : null;
  };

  // 1. The drawn box: the line of a wrapped link nearest the pointer, grown by --tip-outset.
  const anchor = (h) => {
    const rects = [...h.getClientRects()].filter((r) => r.width || r.height);
    let r = rects[0] ?? h.getBoundingClientRect();
    if (rects.length > 1 && pointer) {
      const d = (q) => Math.hypot(Math.max(q.left - pointer.x, 0, pointer.x - q.right), Math.max(q.top - pointer.y, 0, pointer.y - q.bottom));
      r = rects.reduce((a, b) => (d(b) < d(a) ? b : a));
    }
    const o = num(getComputedStyle(h), '--tip-outset');
    return { left: r.left - o, right: r.right + o, top: r.top - o, bottom: r.bottom + o };
  };
  // 2. The visible area, in the same (layout viewport) coordinates as the rects.
  const area = (style) => {
    const vv = window.visualViewport, de = document.documentElement;
    const x = vv ? vv.offsetLeft : 0, y = vv ? vv.offsetTop : 0;
    const w = vv ? vv.width : de.clientWidth, h = vv ? vv.height : de.clientHeight;
    const e = (s) => num(style, `--tip-edge-${s}`, 8);
    return { left: x + e('left'), top: y + e('top'), right: x + w - e('right'), bottom: y + h - e('bottom'), view: { left: x, top: y, right: x + w, bottom: y + h } };
  };
  // The page column: the content box of the outermost ancestor inset from
  // the screen (side padding or a max-width), or of the nearest ancestor
  // marked data-tip-bound. The tip keeps to its sides, so it lines up with
  // the page's text instead of running into the gutter. None (a control
  // fixed outside any column), or one too narrow to hold a tip: the screen.
  const contentBox = (n) => {
    const r = n.getBoundingClientRect(), s = getComputedStyle(n);
    const px = (p) => parseFloat(s[p]) || 0;
    return { left: r.left + px('borderLeftWidth') + px('paddingLeft'), right: r.right - px('borderRightWidth') - px('paddingRight') };
  };
  const column = (h, a, v) => {
    const named = h.parentElement?.closest('[data-tip-bound]');
    let col = named ? contentBox(named) : null;
    if (!col) {
      const full = v.view.right - v.view.left;
      for (let n = h.parentElement; n && n !== document.documentElement; n = n.parentElement) {
        const c = contentBox(n);
        if (c.right - c.left < full - 1) col = c; // keeps going: the outermost wins
      }
    }
    const mid = (a.left + a.right) / 2;
    if (!col || col.right - col.left < 2 * MIN_W || mid < col.left || mid > col.right) return v;
    // The tip may reach as far as the control's drawn box does (a hover chip
    // past the column edge), so it can line up with it.
    return { ...v, left: Math.max(v.left, Math.min(col.left, a.left)), right: Math.min(v.right, Math.max(col.right, a.right)) };
  };
  // The space a side offers: from the control's edge, past the gap, to the
  // visible area's edge, and the whole visible span across it.
  const space = (s, a, v, gap) =>
    s === 'bottom' ? { w: v.right - v.left, h: v.bottom - a.bottom - gap }
    : s === 'top' ? { w: v.right - v.left, h: a.top - gap - v.top }
    : s === 'right' ? { w: v.right - a.right - gap, h: v.bottom - v.top }
    : { w: a.left - gap - v.left, h: v.bottom - v.top };
  const MIN_W = 96; // a column narrower than this breaks words letter by letter
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));

  const place = (h) => {
    const t = el(), style = getComputedStyle(t);
    const a = anchor(h), gap = num(style, '--tip-offset', 4);
    const v = column(h, a, area(style));
    // Out of sight: nothing to point at.
    if (a.bottom < v.view.top || a.top > v.view.bottom || a.right < v.view.left || a.left > v.view.right) return false;
    const vw = Math.max(0, v.right - v.left), vh = Math.max(0, v.bottom - v.top);
    const pref = OPPOSITE[h.getAttribute('data-tip-side')] ? h.getAttribute('data-tip-side') : 'bottom';
    const order = [...new Set([side && current === h ? side : pref, pref, OPPOSITE[pref], ...ACROSS[pref]])];
    const measure = (maxW, maxH = '') => {
      t.style.maxWidth = maxW;
      t.style.maxHeight = maxH;
      const r = t.getBoundingClientRect(); // exact, so edges meet to the subpixel
      return { w: r.width, h: r.height };
    };
    const natural = measure(`min(var(--tip-max-w), ${vw}px)`);
    // 3. Each side in order, at the tip's own width capped by that side's room;
    // 4. then each side again as wide as it allows: fewer, longer lines.
    let pick = null, box = natural;
    search: for (const wide of [false, true]) {
      for (const s of order) {
        const sp = space(s, a, v, gap);
        if (sp.h <= 0 || sp.w < Math.min(MIN_W, natural.w)) continue;
        box = measure(wide ? `${sp.w}px` : `min(var(--tip-max-w), ${sp.w}px)`);
        if (box.w <= sp.w + 0.5 && box.h <= sp.h + 0.5) { pick = s; break search; }
      }
    }
    // Fits nowhere whole: the side with the most room, the tip cut to it.
    if (!pick) {
      const usable = order.map((s) => [s, space(s, a, v, gap)]).filter(([, sp]) => sp.h > 0 && sp.w >= Math.min(MIN_W, natural.w));
      if (usable.length) {
        const [s, sp] = usable.reduce((x, y) => (y[1].w * y[1].h > x[1].w * x[1].h ? y : x));
        pick = s;
        box = measure(`${sp.w}px`, `${sp.h}px`);
      } else {
        // The control fills the screen: no side is free, so it covers part of it.
        pick = order[0];
        box = measure(`min(var(--tip-max-w), ${vw}px)`, `${vh}px`);
      }
    }
    // 5. Centre along the side. Centred won't fit: line an edge up with the
    // control's same edge (its drawn box), so the two read as one. Only when
    // even that won't fit does it slide to the area's edge.
    const align = (centre, start, end, size, lo, hi) => {
      let p = centre - size / 2;
      if (p < lo) p = start >= lo && start + size <= hi ? start : lo;
      else if (p + size > hi) p = end <= hi && end - size >= lo ? end - size : hi - size;
      return clamp(p, lo, Math.max(lo, hi - size));
    };
    let x, y;
    if (pick === 'bottom' || pick === 'top') {
      x = align((a.left + a.right) / 2, a.left, a.right, box.w, v.left, v.right);
      y = pick === 'bottom' ? a.bottom + gap : a.top - gap - box.h;
      y = clamp(y, v.top, Math.max(v.top, v.bottom - box.h));
    } else {
      y = align((a.top + a.bottom) / 2, a.top, a.bottom, box.h, v.top, v.bottom);
      x = pick === 'right' ? a.right + gap : a.left - gap - box.w;
      x = clamp(x, v.left, Math.max(v.left, v.right - box.w));
    }
    // Exact, not rounded: the gap stays --tip-offset at any zoom.
    t.style.left = `${x}px`;
    t.style.top = `${y}px`;
    t.dataset.side = pick;
    side = pick;
    return true;
  };

  // The colour the control draws behind itself right now, as opaque sRGB:
  // --tip-bg set on it, else its own background, else its ::before or
  // ::after (a hover chip), laid over whatever is behind it when see-through.
  let ink = null;
  const rgba = (c) => {
    if (!ink) { ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); ink.canvas.width = ink.canvas.height = 1; }
    ink.clearRect(0, 0, 1, 1);
    ink.fillStyle = '#0000';
    ink.fillStyle = c;
    ink.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ink.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, under) => top.slice(0, 3).map((c, i) => c * top[3] + under[i] * (1 - top[3])).concat(1);
  const behind = (node) => {
    const layers = [];
    for (let n = node; n; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] >= 1) break;
    }
    let base = layers.at(-1)?.[3] >= 1 ? layers.pop() : [255, 255, 255, 1];
    while (layers.length) base = over(layers.pop(), base);
    return base;
  };
  // → { bg, from }: the colour, and the style that draws it (whose
  // transition the tip then moves with).
  // The background a box is settling on: while its hover or focus fill is
  // still fading in, the computed colour is mid-way (often transparent), so
  // read where the running transition ends instead.
  const settled = (h, p, s) => {
    const run = h.getAnimations({ subtree: true }).find((a) => a.transitionProperty === 'background-color' && a.effect?.target === h && (a.effect.pseudoElement ?? null) === p);
    return run?.effect.getKeyframes().at(-1)?.backgroundColor || s.backgroundColor;
  };
  const owner = (h) => {
    const self = getComputedStyle(h);
    const pseudo = (p) => { const s = getComputedStyle(h, p); return s.content === 'none' || s.display === 'none' ? null : [settled(h, p, s), s]; };
    const sources = [[self.getPropertyValue('--tip-bg').trim(), self], [settled(h, null, self), self], ...['::before', '::after'].map(pseudo).filter(Boolean)];
    for (const [c, from] of sources) {
      if (!c) continue;
      const drawn = rgba(c);
      if (drawn[3] <= 0) continue;
      const [r, g, b] = (drawn[3] >= 1 ? drawn : over(drawn, behind(h.parentElement))).map(Math.round);
      return { bg: `rgb(${r} ${g} ${b})`, from };
    }
    return { bg: '', from: self };
  };
  // A computed list split on its top-level commas: cubic-bezier(a, b, c, d) stays whole.
  const list = (v) => {
    const out = [];
    let depth = 0, cur = '';
    for (const ch of v) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && !depth) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    return [...out, cur.trim()];
  };
  // How the control's hover colour moves: the duration, easing and delay of
  // its background transition (background-color, background or all).
  const motion = (s) => {
    const i = list(s.transitionProperty).findIndex((p) => p === 'background-color' || p === 'background' || p === 'all');
    if (i < 0) return null;
    const at = (v) => { const l = list(v); return l[i % l.length]; };
    return { duration: at(s.transitionDuration), ease: at(s.transitionTimingFunction), delay: at(s.transitionDelay) };
  };
  const setVar = (t, name, v) => (v ? t.style.setProperty(name, v) : t.style.removeProperty(name));

  const open = (h) => {
    if (!h.isConnected) return; // removed while the delay ran
    const t = el();
    t.textContent = h.getAttribute('data-tip') || h.getAttribute('aria-label');
    clearTimeout(leaving);
    const { bg, from } = owner(h);
    setVar(t, '--tip-owner-bg', bg);
    // Fade with the control's hover: same duration, easing and delay.
    const m = motion(from);
    setVar(t, '--tip-owner-duration', m?.duration);
    setVar(t, '--tip-owner-ease', m?.ease);
    setVar(t, '--tip-owner-delay', m?.delay);
    // Text: black or white, whichever contrasts more with the background the
    // tip really has (a project's own --tip-bg included). The two tie at
    // luminance 0.179, so the winner is never under 4.5:1.
    const shown = rgba(getComputedStyle(t).backgroundColor);
    const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const [r, g, b] = shown[3] >= 1 ? shown : over(shown, behind(h));
    const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    t.style.setProperty('--tip-owner-fg', lum > 0.179 ? '#000' : '#fff');
    if (!t.matches(':popover-open')) t.showPopover();
    if (current !== h) side = null;
    current = h;
    if (!place(h)) return hide();
    t.classList.add('is-shown');
    watch.disconnect();
    watch.observe(h);
    watch.observe(t);
    gone.disconnect();
    gone.observe(document.body, { childList: true, subtree: true });
    warm = true;
  };
  const show = (h) => {
    clearTimeout(timer);
    clearTimeout(cool);
    if (current === h) return;
    if (warm) open(h);
    else {
      const wait = num(getComputedStyle(el()), '--tip-delay', 0);
      if (wait > 0) timer = setTimeout(() => open(h), wait);
      else open(h); // no delay: the same frame as the hover
    }
  };
  const hide = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = 0;
    if (!current) return;
    current = null;
    side = null;
    watch.disconnect();
    gone.disconnect();
    tip.classList.remove('is-shown');
    // Fade out as the hover does, then leave the top layer; showing again
    // first cancels this, and the tip fades back from where it is.
    const s = getComputedStyle(tip);
    const ms = (v) => parseFloat(v) * (/ms$/.test(v) ? 1 : 1000) || 0;
    const wait = ms(list(s.transitionDuration)[0]) + ms(list(s.transitionDelay)[0]);
    clearTimeout(leaving);
    const leave = () => { if (!current && tip.matches(':popover-open')) tip.hidePopover(); };
    if (wait > 0) leaving = setTimeout(leave, wait); else leave();
    clearTimeout(cool);
    cool = setTimeout(() => { warm = false; }, 300);
  };
  // Follow the control; once a frame at most.
  function reflow() {
    if (!current || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!current) return;
      if (!current.isConnected || !place(current)) hide();
    });
  }

  root.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    pointer = { x: e.clientX, y: e.clientY };
    const h = host(e.target);
    if (h) show(h);
  });
  root.addEventListener('pointerout', (e) => {
    const h = host(e.target);
    if (h && !h.contains(e.relatedTarget)) { if (h === current) hide(); else clearTimeout(timer); }
  });
  root.addEventListener('focusin', (e) => {
    const h = host(e.target);
    if (h && h.matches(':focus-visible')) { pointer = null; show(h); }
  });
  root.addEventListener('focusout', hide);
  root.addEventListener('pointerdown', hide);
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) hide(); });
  addEventListener('scroll', reflow, { capture: true, passive: true });
  addEventListener('resize', reflow);
  window.visualViewport?.addEventListener('resize', reflow);
  window.visualViewport?.addEventListener('scroll', reflow);
}
