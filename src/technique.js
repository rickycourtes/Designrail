// Technique: hacks with a known better way. Each rule names a pattern a CSS
// scan can see for sure, and every hit says what to do instead. Where the
// better way follows from the CSS alone, the hit carries `fix`: edits that
// `designrail fix` previews and `--write` applies. The rest need markup or
// judgment, so they only suggest.
//
// A block is exempt with `/* designrail-ignore: reason */` on its own inside
// it; an ignore with no reason doesn't count here.
import { splitTop } from './css.js';

// Classes the foundation's parts own: the first class each selector names
// (.btn in `.btn.primary`, .field in `.field > .label`). Layout helpers aren't parts.
const HELPERS = new Set(['stack', 'row', 'tight', 'loose', 'muted', 'small', 'dot', 'inset', 'end', 'actions', 'sr-only']);
export function foundationClasses(foundation) {
  const out = new Set();
  for (const f of foundation.files) {
    if (!/parts\/(?!base)/.test(f.path)) continue;
    for (const r of f.rules) for (const part of splitTop(r.sel ?? '')) {
      const c = /\.([\w-]+)/.exec(part.split(/[\s>+~]+/)[0] ?? '')?.[1];
      if (c && !HELPERS.has(c)) out.add(c);
    }
  }
  return out;
}

export const TECHNIQUE = ['sibling-margin', 'cancel-margin', 'margin-math', 'abs-center', 'important-override', 'specificity-hack', 'viewport-vh', 'padding-ratio', 'float-layout', 'sr-only-copy', 'interaction-states', 'scroll-inset', 'no-bleed', 'link-underline', 'link-inline', 'link-cover', 'animate-out', 'animate-cutoff'];

const MARGIN = /^margin(-(top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?$/;
const NEUTRAL = new Set(['0', '0px', '0rem', 'auto', 'inherit', 'initial', 'unset', 'revert', 'revert-layer']);
// Top-level words of a value: `calc(a - b) auto` is two.
const words = (v) => {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of v.trim()) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (/\s/.test(ch) && !depth) { if (cur) out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
};
// A margin that spaces something: any part that isn't 0 or auto.
const spaces = (v) => words(v).some((w) => !NEUTRAL.has(w.toLowerCase()));
const squash = (v) => v.replace(/\s+/g, '');

// The compound a selector styles, and the combinator that reaches it.
function lastStep(sel) {
  let depth = 0;
  for (let i = sel.length - 1; i >= 0; i--) {
    const c = sel[i];
    if (c === ')' || c === ']') depth++;
    else if (c === '(' || c === '[') depth--;
    else if (!depth && /[\s>+~]/.test(c)) {
      let j = i;
      while (j >= 0 && /[\s>+~]/.test(sel[j])) j--;
      const comb = sel.slice(j + 1, i + 1).trim() || ' ';
      return { subject: sel.slice(i + 1), comb, before: sel.slice(0, j + 1) };
    }
  }
  return { subject: sel, comb: null, before: '' };
}
const NOT_FIRST = /:not\(\s*:(first|last)-(child|of-type)\s*\)|:nth-(child|of-type)\(\s*n\s*\+\s*2\s*\)/;

// The four sides of a box shorthand or longhand, as written.
const SIDES = ['top', 'right', 'bottom', 'left'];
const LOGICAL = { 'inline-start': 'left', 'inline-end': 'right', 'block-start': 'top', 'block-end': 'bottom' };
function box(decls, prop) {
  const out = {};
  for (const d of decls) {
    if (d.prop === prop) {
      const w = words(d.value);
      const [t, r = t, b = t, l = r] = w;
      Object.assign(out, { top: t, right: r, bottom: b, left: l });
    } else if (d.prop === `${prop}-inline` || d.prop === `${prop}-block`) {
      const [a, z = a] = words(d.value);
      if (d.prop.endsWith('inline')) Object.assign(out, { left: a, right: z }); else Object.assign(out, { top: a, bottom: z });
    } else if (d.prop.startsWith(`${prop}-`)) {
      const side = d.prop.slice(prop.length + 1);
      out[LOGICAL[side] ?? side] = d.value.trim();
    }
  }
  return out;
}
// `-x`, `calc(x * -1)`, `calc(-1 * x)` → x.
function negated(v) {
  const s = squash(v);
  return /^-(?!-)(.+)$/.exec(s)?.[1] ?? /^calc\((.+)\*-1\)$/.exec(s)?.[1] ?? /^calc\(-1\*(.+)\)$/.exec(s)?.[1] ?? null;
}

// The ratio a percentage padding stands for: 56.25% → 16 / 9.
const RATIOS = [[16, 9], [4, 3], [3, 2], [16, 10], [21, 9], [1, 1], [9, 16], [3, 4], [2, 3]];
function ratioOf(pct) {
  const r = RATIOS.find(([w, h]) => Math.abs((h / w) * 100 - pct) < 0.01);
  if (r) return r[0] === r[1] ? '1' : `${r[0]} / ${r[1]}`;
  return `100 / ${+pct.toFixed(4)}`;
}

// scroll-inset: the axes a rule makes scroll (overflow auto or scroll).
const SCROLLS = /^(auto|scroll|overlay)$/;
function scrollAxes(decls) {
  const ax = { x: false, y: false };
  for (const d of decls) {
    const w = words(d.value).map((v) => v.toLowerCase());
    if (d.prop === 'overflow') { const [x, y = x] = w; ax.x = SCROLLS.test(x ?? ''); ax.y = SCROLLS.test(y ?? ''); }
    else if (d.prop === 'overflow-x' || d.prop === 'overflow-inline') ax.x = SCROLLS.test(w[0] ?? '');
    else if (d.prop === 'overflow-y' || d.prop === 'overflow-block') ax.y = SCROLLS.test(w[0] ?? '');
  }
  return ax;
}
const AXIS_SIDES = { x: ['left', 'right'], y: ['top', 'bottom'] };
const spaced = (b, sides) => sides.filter((s) => b[s] && spaces(b[s]));
const DOCUMENT = /^(html|body|:root)$/;

const PROSE = /^(img|svg|picture|figure|video|canvas|iframe|object)\b/;

// link-underline, link-inline: a text link is words in a line, never
// underlined and never a full-width bar. A link is a selector whose subject
// is an `a` (or :link / :any-link) that no part class claims.
const LINK = /^(?::(?:where|is)\(\s*)?a(?![\w-])|:(?:any-)?link\b/;
const LINK_PARTS = ['btn', 'icon-btn', 'menu-item', 'pill', 'card'];
// Underlines that mean something other than a link.
const MARKS = /^(abbr|ins|u)\b|::(spelling|grammar)-error/;
const BLOCK = /^(block|flex|grid|table|list-item|flow-root)$/;
const FULL = /^(100%|stretch|-webkit-fill-available|-moz-available|100vw)$/;

// interaction-states: an interactive element has five looks: default,
// :hover, :focus-visible (looking like its active fill, never an outline),
// :active (which stays while it is current or on), and disabled. A selector
// reduced to the element it styles: every state, every disabled guard and
// any :has() that only asks for focus taken out, so `.a:hover .b`,
// `.a .b:focus-visible` and `.a:has(:focus-visible) .b` all read `.a .b`.
const groups = (s, name) => {
  const out = [];
  const re = new RegExp(`:${name}\\(`, 'g');
  let m;
  while ((m = re.exec(s))) {
    let depth = 1, i = m.index + m[0].length;
    for (; i < s.length && depth; i++) { if (s[i] === '(') depth++; else if (s[i] === ')') depth--; }
    out.push(s.slice(m.index, i));
    re.lastIndex = i;
  }
  return out;
};
const DISABLED = /:disabled\b|\[aria-disabled[^\]]*\]|\.is-disabled\b|:enabled\b/;
const GUARD = (sel) => groups(sel, 'not').some((g) => DISABLED.test(g));
// The active state, pressed or kept on: :active, and the states that stay
// while a control is current or on.
const ACTIVE = /:active\b|\.is-active\b|:checked\b|\[aria-(current|pressed|expanded|selected|checked)\b[^\]]*\]/;
function element(sel) {
  let s = sel;
  for (const g of groups(s, 'has')) if (/:focus-(visible|within)|\.is-focus\b|:active\b|\.is-active\b/.test(g)) s = s.replace(g, '');
  // A :not() that only qualifies a state ([aria-current]:not([aria-current='false'])) goes with it.
  for (const g of groups(s, 'not')) if (DISABLED.test(g) || /^:not\(\s*\[aria-(current|pressed|expanded|selected|checked)\b[^\]]*\]\s*\)$/.test(g)) s = s.replace(g, '');
  s = s.replace(/:(hover|focus-visible|focus-within|active|disabled|enabled|checked)\b|\.is-(hover|focus|active|disabled)\b|\[aria-(disabled|current|pressed|expanded|selected|checked)\b[^\]]*\]/g, '');
  let prev;
  do { prev = s; s = s.replace(/:(is|where)\(\s*(,\s*)*\)/g, ''); } while (s !== prev);
  return s.replace(/\s*([>+~])\s*/g, ' $1 ').replace(/\s+/g, ' ').trim();
}
const HOVER = /:hover\b/, PRESS = /:active\b/, FOCUSED = /:focus-(visible|within)\b/;
const BARE_FOCUS = /:focus(?![\w-])(?!:not\(\s*:focus-visible\s*\))/;
const NO_LINE = /^(none|0|0px|hidden)$/;
const NATIVE = /^(button|input|select|textarea)\b/;
// Every interactive element a file styles, and which of its states it has:
// the same elements `check` holds to the rule. An element is interactive
// once it has a hover look; a :focus:not(:focus-visible) reset and a block
// exempted with a reason are not looks.
const ownRules = (f) => f.rules.filter((r) => r.sel && r.sel !== '@font-face' && ['css', 'style', 'css-in-js'].includes(r.origin));
function fileStates(f) {
  const els = new Map();
  for (const r of ownRules(f)) for (const raw of splitTop(r.sel)) {
    if (r.ignore?.reason) continue;
    const sel = raw.trim(), has = groups(sel, 'has');
    if (/:focus:not\(\s*:focus-visible\s*\)/.test(sel)) continue;
    const look = {
      hover: HOVER.test(sel) || /\.is-hover\b/.test(sel),
      focus: FOCUSED.test(sel) || /\.is-focus\b/.test(sel) || has.some((g) => FOCUSED.test(g)),
      active: ACTIVE.test(sel) || has.some((g) => ACTIVE.test(g)),
      disabled: DISABLED.test(sel.replace(/:not\(.*?\)/g, '')),
    };
    if (!Object.values(look).some(Boolean)) continue;
    const el = element(sel);
    const e = els.get(el) ?? els.set(el, { el, file: f.path, line: r.line, hover: false, focus: false, active: false, disabled: false, native: false }).get(el);
    for (const k of Object.keys(look)) e[k] ||= look[k];
    e.native ||= NATIVE.test(lastStep(sel).subject);
  }
  return [...els.values()].filter((e) => e.hover).map((e) => ({ ...e, needsDisabled: e.native || e.disabled }));
}
// → [{ el, file, line, hover, focus, active, disabled, needsDisabled, missing }]
// for every non-token file: what `audit` lists under States.
export function stateTable(model) {
  const out = [];
  for (const f of model.files) {
    if (model.tokenFiles?.has(f.path)) continue;
    const own = ownRules(f), same = new Set([...sameLooks(own).values(), ...samePairs(own)]);
    for (const e of fileStates(f)) {
      if (same.has(e.el)) { e.active = false; e.sameAsHover = true; }
      out.push({ ...e, missing: ['focus', 'active', ...(e.needsDisabled ? ['disabled'] : [])].filter((k) => !e[k]).map((k) => (k === 'focus' ? 'focus-visible' : k)) });
    }
  }
  return out;
}
function sameLooks(own) {
  // Same look: what each element's hover and pressed rules set, merged, so a
  // pressed state that only repeats the hover look counts as missing. An
  // element is matched with the ones it nests in or around (`.a .card` and
  // `.card`), and :has(:active) counts as pressed; a state that stays on does
  // not, since it is not the look of a press.
  const looks = new Map();
  const look = (el) => looks.get(el) ?? looks.set(el, { hover: new Map(), press: new Map(), line: 0, sel: '' }).get(el);
  for (const r of own) {
    if (r.ignore?.reason) continue;
    const ds = r.decls.filter((d) => !d.ignored);
    for (const raw of splitTop(r.sel)) {
      const sel = raw.trim();
      const pressed = PRESS.test(sel) || groups(sel, 'has').some((g) => PRESS.test(g));
      const hovered = HOVER.test(sel) && !pressed;
      if (!pressed && !hovered) continue;
      const e = look(element(sel));
      if (hovered && !e.line) { e.line = r.line; e.sel = sel; }
      for (const d of ds) (pressed ? e.press : e.hover).set(d.prop, squash(d.value));
    }
  }
  const related = (a, b) => a === b || a.endsWith(' ' + b) || b.endsWith(' ' + a);
  const sameLook = new Map();
  for (const [el, e] of looks) {
    if (!e.line) continue;
    const h = new Map(), p = new Map();
    for (const [other, o] of looks) if (related(el, other)) { for (const [k, v] of o.hover) h.set(k, v); for (const [k, v] of o.press) p.set(k, v); }
    if (p.size && h.size === p.size && [...h].every(([k, v]) => p.get(k) === v)) sameLook.set(e.sel, el);
  }
  return sameLook;
}
const PAIR_RE = /^(--[\w-]*?)-hover$/;
// An element whose --x-press (or -active, -pressed) matches its --x-hover.
function samePairs(own) {
  const out = new Set();
  for (const r of own) {
    if (r.ignore?.reason) continue;
    for (const d of r.decls) {
      const m = !d.ignored && PAIR_RE.exec(d.prop);
      const twin = m && r.decls.find((x) => !x.ignored && ['press', 'pressed', 'active'].some((k) => x.prop === `${m[1]}-${k}`));
      if (twin && squash(twin.value) === squash(d.value)) for (const sel of splitTop(r.sel)) out.add(element(sel.trim()));
    }
  }
  return out;
}
function stateHits(f) {
  const own = ownRules(f);
  const focused = new Set(), disabled = new Set(), reset = new Set(), pressed = new Set();
  for (const r of own) for (const sel of splitTop(r.sel)) {
    if (ACTIVE.test(sel) || groups(sel, 'has').some((g) => ACTIVE.test(g))) pressed.add(element(sel));
    if (FOCUSED.test(sel) || groups(sel, 'has').some((g) => FOCUSED.test(g))) focused.add(element(sel));
    if (DISABLED.test(sel.replace(/:not\(.*?\)/g, ''))) {
      disabled.add(element(sel));
      if (HOVER.test(sel) || PRESS.test(sel) || /\.is-(hover|active)\b/.test(sel)) reset.add(element(sel));
    }
  }
  const sameLook = sameLooks(own);
  const PAIR = /^(--[\w-]*?)-(hover)$/;
  return (r, sels, decls, hit) => {
    // A part's hover and press set from the same value: --x-hover and
    // --x-press (or -active, -pressed) in one rule.
    for (const d of r.decls) {
      const m = !d.ignored && PAIR.exec(d.prop);
      if (!m) continue;
      const twin = r.decls.find((x) => !x.ignored && ['press', 'pressed', 'active'].some((k) => x.prop === `${m[1]}-${k}`));
      if (twin && squash(twin.value) === squash(d.value)) hit('interaction-states', twin.line, `${r.sel} { ${twin.prop}: ${twin.value} } presses to the same look as ${d.prop} (missing: active); instead: a pressed value of its own, a step past the hover one`, `${twin.prop}|same`);
    }
    for (const raw of sels) {
      const sel = raw.trim();
      if (BARE_FOCUS.test(sel)) { hit('interaction-states', r.line, `${sel} styles :focus, which a pointer press also sets; instead: :focus-visible, with the active fill`, `${sel}|focus`); continue; }
      const out = decls.find((d) => /^outline(-style)?$/.test(d.prop) && !NO_LINE.test(d.value.trim()) && !/^var\(--focus-ring\)$/.test(squash(d.value)));
      if (out && (FOCUSED.test(sel) || /\.is-focus\b/.test(sel))) hit('interaction-states', out.line, `${sel} { ${out.prop}: ${out.value} } draws focus as an outline; instead: the active fill (the control's pressed background), padded around its text`, `${sel}|outline`);
      const lit = HOVER.test(sel) || PRESS.test(sel);
      if (!lit) continue;
      const el = element(sel);
      if (HOVER.test(sel) && !FOCUSED.test(sel) && !focused.has(el)) hit('interaction-states', r.line, `${sel} has a hover state but ${el} has no :focus-visible one in this file (missing: focus-visible); instead: give ${el}:focus-visible its active look`, `${sel}|hover`);
      if (HOVER.test(sel) && !ACTIVE.test(sel) && !pressed.has(el)) hit('interaction-states', r.line, `${sel} has a hover state but ${el} has no pressed one in this file (missing: active); instead: give ${el} its pressed look with ${lastStep(sel.replace(/:hover\b/g, '')).before && !HOVER.test(lastStep(sel).subject) ? `:has(:active) on the element that is pressed (as ${sel.replace(/:hover\b/, ':has(:active)')})` : `${el}:active`}, kept while current or on ([aria-current], [aria-pressed='true']…)`, `${sel}|active`);
      if (sameLook.has(sel)) hit('interaction-states', r.line, `${sel} has a hover state but ${el} presses to the same look (missing: active); instead: give ${el.replace(/(::?[\w-]+)?$/, (m) => (m.startsWith('::') ? ':active' + m : m + ':active'))} a look of its own, a step past the hover one`, `${sel}|same`);
      const subject = lastStep(sel).subject;
      if (!GUARD(sel) && !DISABLED.test(sel) && !reset.has(el) && (disabled.has(el) || NATIVE.test(subject))) {
        hit('interaction-states', r.line, `${sel} still lights ${el} when it is disabled (missing: disabled)${disabled.has(el) ? '' : ', and a native control can be'}; instead: ${el}:not(:disabled, [aria-disabled='true']) for the state, or a disabled rule that resets it`, `${sel}|disabled`);
      }
    }
  };
}


// animate-out: what animates in animates out. An entrance (a finite
// `animation` on a rule that isn't a scroll timeline or reduced motion) needs
// an exit for the same element in the file: a rule on a leaving state
// (.leaving, .closing, [data-state=closed], :not([open])…) that has a
// transition or animation of its own.
const EXIT_STATE = /\[hidden\]|\.(is-)?(leaving|closing|closed|exit|exiting|out|hiding|hidden)\b|\[(data-)?(state|closing|leaving)(=['"]?(closed|closing|leaving|hidden)['"]?)?\]|:not\(\s*(\[open\]|\.(is-)?(open|show|shown|visible|active)\b|:popover-open|:modal)\s*\)/;
const MOTION = /^(transition(-[\w-]+)?|animation(-name)?)$/;
function entrance(r) {
  if (/prefers-reduced-motion/.test(r.media ?? '')) return null;
  const decls = r.decls.filter((d) => !d.ignored);
  if (decls.some((d) => d.prop === 'animation-timeline' || /\bscroll\(|\bview\(/.test(d.value))) return null;
  return decls.find((d) => /^animation(-name)?$/.test(d.prop) && !/^(none|inherit|initial|unset)\b/.test(d.value.trim()) && !/\binfinite\b/.test(d.value)
    && !(d.prop === 'animation' && /^0(ms|s)?\b/.test(d.value.trim()))) ?? null;
}
function classesOf(sel) { return [...sel.replace(/::?[\w-]+(\([^)]*\))?/g, '').matchAll(/\.([\w-]+)/g)].map((m) => m[1]); }
function exitIndex(f) {
  const exits = [], trans = new Set();
  const moves = (r) => r.decls.some((d) => !d.ignored && MOTION.test(d.prop) && !/^(none|0(ms|s)?)$/.test(d.value.trim()));
  for (const r of f.rules) {
    if (!r.sel || /prefers-reduced-motion/.test(r.media ?? '')) continue;
    const own = moves(r);
    for (const sel of splitTop(r.sel)) {
      const cls = classesOf(sel.replace(EXIT_STATE, ''));
      if (EXIT_STATE.test(sel)) exits.push({ cls: new Set(cls), own });
      else if (own && r.decls.some((d) => /^transition/.test(d.prop))) cls.forEach((c) => trans.add(c));
    }
  }
  // A closed state animates out by a transition of its own, or one on the base rule it shares a class with.
  return (sel) => { const cls = classesOf(sel); return exits.some((e) => !e.cls.size || cls.some((c) => e.cls.has(c) && (e.own || trans.has(c)))); };
}

// → [{ rule, file, line, msg, key, fix? }]; fix = [{ start, end, text, from }].
// `read(path)` gives a file's source; without it (check, audit) hits carry no fix.
export function techniqueHits(model, { parts = new Set(), read = null } = {}) {
  const out = [];
  for (const f of model.files) {
    if (model.tokenFiles?.has(f.path)) continue;
    const src = read ? read(f.path) : null;
    const states = stateHits(f);
    const hasExit = exitIndex(f);
    const animated = new Set(f.rules.filter((x) => x.sel && entrance(x)).flatMap((x) => splitTop(x.sel).flatMap(classesOf)));
    for (const r of f.rules) {
      if (!['css', 'style', 'css-in-js'].includes(r.origin) || !r.sel || r.sel === '@font-face') continue;
      if (r.ignore?.reason) continue;
      const note = r.ignore ? ' (designrail-ignore needs a reason to count)' : '';
      const hit = (rule, line, msg, key, fix) => out.push({ rule, file: f.path, line, msg: msg + note, key: `${r.sel}|${key}`, ...(fix ? { fix } : {}) });
      const decls = r.decls.filter((d) => !d.ignored && !d.prop.startsWith('--'));
      const get = (p) => [...decls].reverse().find((d) => d.prop === p);
      const sels = splitTop(r.sel);

      // sibling-margin: spacing set on an item instead of a gap on its parent.
      const margins = decls.filter((d) => MARGIN.test(d.prop) && spaces(d.value));
      for (const sel of sels) {
        const { subject, comb } = lastStep(sel.trim());
        if (!(comb === '+' || comb === '~' || NOT_FIRST.test(subject))) continue;
        for (const d of margins) hit('sibling-margin', d.line, `${sel.trim()} { ${d.prop}: ${d.value} } spaces siblings with their own margin; instead: gap on the parent, and a wrapper per group where the spacing differs`, `${sel.trim()}|${d.prop}`, src && gapFix(model, f, src, r, sel.trim(), d));
        break;
      }

      // cancel-margin: padding P with margin -P on the same side.
      const pad = box(decls, 'padding'), mar = box(decls, 'margin');
      const cancelled = SIDES.filter((s) => pad[s] && mar[s] && negated(mar[s]) === squash(pad[s]));
      if (cancelled.length) {
        const d = decls.find((x) => x.prop.startsWith('margin'));
        hit('cancel-margin', d.line, `${r.sel}: margin cancels padding (${cancelled.join(', ')}) to grow the hit area without moving it; instead: a ::before with a negative inset, or a real 44px target (--control-h)`, 'cancel');
      }

      // margin-math: a margin worked out by subtracting tokens, undoing another rule.
      for (const d of decls) if (MARGIN.test(d.prop) && /calc\([^]*var\(--[\w-]+\)\s*-\s*var\(--[\w-]+\)/.test(d.value)) {
        hit('margin-math', d.line, `${r.sel} { ${d.prop}: ${d.value} } subtracts one token from another to undo some other rule; instead: fix the rule being undone, so a scale step is enough`, d.prop);
      }

      // abs-center: centring by offset and pull-back.
      const pos = get('position')?.value.trim();
      const half = ['top', 'left', 'inset-block-start', 'inset-inline-start'].some((p) => squash(get(p)?.value ?? '') === '50%');
      const pull = /translate[XY]?\(\s*-50%/.test(get('transform')?.value ?? '') || /^-50%/.test(get('translate')?.value.trim() ?? '');
      if ((pos === 'absolute' || pos === 'fixed') && half && pull) {
        hit('abs-center', get('position').line, `${r.sel}: centred with position, 50% and translate(-50%); instead: display: grid; place-items: center on the container`, 'center');
      }

      // important-override: !important to beat a foundation part.
      if (parts.size && !/prefers-reduced-motion/.test(r.media ?? '')) {
        const imp = decls.filter((d) => d.important);
        const part = imp.length && sels.map((s) => [...lastStep(s.trim()).subject.matchAll(/\.([\w-]+)/g)].map((m) => m[1]).find((c) => parts.has(c))).find(Boolean);
        if (part) hit('important-override', imp[0].line, `${r.sel} forces .${part} with !important (${imp.map((d) => d.prop).slice(0, 3).join(', ')}); instead: a variant that sets its knobs (--${part.split('-')[0]}-…)`, 'important');
      }

      // specificity-hack: a selector repeated or bumped only to win.
      for (const sel of sels) {
        const compounds = sel.split(/[\s>+~]+/);
        const doubled = compounds.some((c) => { const cls = [...c.matchAll(/\.([\w-]+)/g)].map((m) => m[1]); return new Set(cls).size < cls.length; });
        const bumped = /:(not|is)\(\s*#[\w-]+\s*\)/.test(sel);
        if (doubled || bumped) { hit('specificity-hack', r.line, `${sel.trim()} ${doubled ? 'repeats a class' : 'adds an id inside :not()/:is()'} only to win on specificity; instead: @layer, or a variant class`, `${sel.trim()}|spec`); break; }
      }

      // viewport-vh: 100vh is taller than the screen on mobile.
      const sizes = decls.filter((d) => /^(min-|max-)?(height|block-size)$/.test(d.prop));
      for (const d of sizes) {
        if (!/\b100vh\b/.test(d.value)) continue;
        if (sizes.some((x) => x !== d && x.prop === d.prop && /\b100dvh\b/.test(x.value))) continue; // vh kept as a fallback
        const at = src && src.slice(d.vstart, d.vend) === d.value ? d.vstart : null;
        hit('viewport-vh', d.line, `${r.sel} { ${d.prop}: ${d.value} } is taller than the visible screen on phones; instead: 100dvh`, d.prop,
          at != null ? [{ start: at, end: d.vend, text: d.value.replace(/\b100vh\b/g, '100dvh'), from: d.value }] : null);
      }

      // padding-ratio: the old aspect-ratio box.
      const h0 = get('height');
      const pr = get('padding-top') ?? get('padding-bottom');
      if (h0 && /^0(px)?$/.test(h0.value.trim()) && pr && /^\d*\.?\d+%$/.test(pr.value.trim())) {
        const ratio = ratioOf(parseFloat(pr.value));
        hit('padding-ratio', pr.line, `${r.sel}: height 0 with ${pr.prop}: ${pr.value} draws an aspect-ratio box; instead: aspect-ratio: ${ratio}`, 'ratio',
          src && [{ start: h0.pstart, end: h0.vend, text: `aspect-ratio: ${ratio}`, from: src.slice(h0.pstart, h0.vend) }, removeDecl(src, pr)]);
      }

      // float-layout: floats for layout, and the clearfix that comes with them.
      const fl = get('float');
      const clearfix = get('clear')?.value.trim() === 'both' && get('content');
      if (fl && /^(left|right|inline-start|inline-end)$/.test(fl.value.trim()) && !sels.every((s) => PROSE.test(lastStep(s.trim()).subject))) {
        hit('float-layout', fl.line, `${r.sel} { float: ${fl.value} } lays out with floats; instead: flex or grid (a float is for wrapping text around an image)`, 'float');
      } else if (clearfix) {
        hit('float-layout', r.line, `${r.sel} is a clearfix; instead: flex or grid on the container, and no floats to clear`, 'clearfix');
      }

      // sr-only-copy: the visually-hidden recipe written out again.
      const isHidden = pos === 'absolute' && squash(get('width')?.value ?? '') === '1px' && squash(get('height')?.value ?? '') === '1px' && get('overflow')?.value.trim() === 'hidden' && (get('clip') || get('clip-path'));
      if (isHidden && !sels.every((s) => /\.sr-only\b/.test(s))) {
        hit('sr-only-copy', r.line, `${r.sel} writes out the visually-hidden recipe; instead: the foundation's .sr-only class on the element`, 'sr-only');
      }

      // scroll-inset: no space outside a scroll view. Its content scrolls to
      // its own edges, so a margin on it, a padding on the box around it, or
      // a padded page cuts that content short of where it is seen.
      const ax = scrollAxes(decls);
      const axes = Object.keys(ax).filter((k) => ax[k]);
      if (axes.length) {
        const sides = axes.flatMap((a) => AXIS_SIDES[a]);
        const out = spaced(mar, sides);
        if (out.length) hit('scroll-inset', decls.find((x) => x.prop.startsWith('margin')).line, `${r.sel} scrolls but has a margin outside it (${out.join(', ')}), so its content stops short of the edge it is seen against; instead: let it reach its container's edges and inset its content with its own padding (--inset, as .scroll does)`, 'margin');
        for (const raw of sels) {
          // Every box the selector names around it: the whole prefix
          // (`.a .b` in `.a .b .s`), each shorter one, and each compound alone.
          const names = [];
          for (let rest = lastStep(raw.trim()).before; rest; rest = lastStep(rest).before) { names.push(rest.trim()); names.push(lastStep(rest).subject.trim()); }
          let before = null, around = null;
          for (const name of new Set(names)) {
            const parent = f.rules.find((x) => x !== r && !x.ignore?.reason && (x.media ?? null) === (r.media ?? null) && splitTop(x.sel ?? '').some((s) => s.trim() === name));
            const pads = parent && spaced(box(parent.decls.filter((d) => !d.ignored), 'padding'), sides);
            if (pads?.length) { before = name; around = pads; break; }
          }
          if (around?.length) hit('scroll-inset', r.line, `${raw.trim()} scrolls inside ${before}'s padding (${around.join(', ')}), so its content is cut at that padding edge; instead: make it a section that reaches ${before}'s edges, pad ${before}'s other sections rather than ${before}, and inset the scroll view's content with its own padding (half the gap where it meets another section)`, `${raw.trim()}|parent`);
        }
      }
      // no-bleed: nothing pushes the page (or any box) wider than the screen,
      // so the page itself never scrolls sideways. A responsive grid's track
      // minimum is capped by its container; a width is never 100vw in flow.
      for (const d of decls) {
        if (!/^grid-template-columns$|^grid(-template)?$/.test(d.prop)) continue;
        for (const m of d.value.matchAll(/repeat\(\s*auto-(?:fill|fit)\s*,\s*minmax\(\s*/g)) {
          const rest = d.value.slice(m.index + m[0].length);
          const first = (() => { let depth = 0; for (let i = 0; i < rest.length; i++) { if (rest[i] === '(') depth++; else if (rest[i] === ')') depth--; else if (rest[i] === ',' && !depth) return rest.slice(0, i).trim(); } return ''; })();
          if (!first || /^0(px|rem|%)?$/.test(first) || /^min\(.*100%\s*\)$/.test(squash(first)) || /^(min-content|auto)$/.test(first) || /%$/.test(first)) continue;
          const at = src && src.slice(d.vstart, d.vend) === d.value ? d.vstart + m.index + m[0].length : null;
          hit('no-bleed', d.line, `${r.sel} { ${d.prop}: … minmax(${first}, …) } keeps every column at least ${first} wide, so on a narrower screen the grid pushes past its box and the page scrolls sideways; instead: minmax(min(${first}, 100%), …)`, `${d.prop}|track`,
            at != null ? [{ start: at, end: at + first.length, text: `min(${first}, 100%)`, from: first }] : null);
        }
      }
      if (!/^(fixed|absolute)$/.test(pos ?? '') && !sels.every((s) => /^dialog\b/.test(lastStep(s.trim()).subject))) {
        for (const d of decls) if (/^(width|min-width|inline-size|min-inline-size)$/.test(d.prop) && /\b100vw\b/.test(d.value) && !/^min\(/.test(d.value.trim())) {
          hit('no-bleed', d.line, `${r.sel} { ${d.prop}: ${d.value} } is the screen plus its scrollbar, so the page scrolls sideways where a scrollbar takes room; instead: 100%, or span a .page's full columns (.bleed)`, `${d.prop}|vw`);
        }
      }

      if (sels.some((s) => DOCUMENT.test(s.trim()))) {
        const pads = spaced(pad, SIDES), body = sels.some((s) => s.trim() === 'body') ? spaced(mar, SIDES) : [];
        if (pads.length || body.length) hit('scroll-inset', decls.find((x) => /^(padding|margin)/.test(x.prop)).line, `${r.sel} ${pads.length ? `pads the page (${pads.join(', ')})` : `gives the page a margin (${body.join(', ')})`}, the outermost scroll view, so anything that scrolls sideways in it is cut short of the screen's edge; instead: no space around the page, and each section pads itself with the inset`, 'document');
      }

      // link-underline: no underline, on a link or anything that would read as one.
      const subjects = sels.map((x) => lastStep(x.trim()).subject);
      for (const d of decls) {
        if (!/^(-webkit-)?text-decoration(-line)?$/.test(d.prop) || !/\bunderline\b/.test(d.value) || subjects.every((x) => MARKS.test(x))) continue;
        hit('link-underline', d.line, `${r.sel} { ${d.prop}: ${d.value} } underlines text; a link is never underlined, and anything else underlined reads as one; instead: no text-decoration (the foundation draws a link's hover as its chip)`, `${d.prop}|underline`, src && underlineFix(src, r, decls, d));
      }
      // link-inline: a text link stays in its line, as wide as its words.
      const links = subjects.filter((x) => { const own = x.replace(/::?(before|after)\b.*$/, ''); return own === x && LINK.test(x) && ![...groups(x, 'not').reduce((a, g) => a.replace(g, ''), x).matchAll(/\.([\w-]+)/g)].some((m) => LINK_PARTS.includes(m[1]) || parts.has(m[1])); });
      if (links.length) {
        const bar = decls.find((d) => (d.prop === 'display' && BLOCK.test(d.value.trim())) || (/^(width|inline-size|min-width|min-inline-size)$/.test(d.prop) && FULL.test(squash(d.value))));
        if (bar) hit('link-inline', bar.line, `${r.sel} { ${bar.prop}: ${bar.value} } makes a text link a full-width bar; a link is words in a line, as wide as its words; instead: leave it inline, and use a part (.btn, .menu-item, a .card) for a row to tap`, `${bar.prop}|bar`);
        const rule = decls.find((d) => /^border-bottom(-(style|width))?$/.test(d.prop) && !/^(none|0(px)?|hidden)$/.test(d.value.trim()));
        if (rule) hit('link-underline', rule.line, `${r.sel} { ${rule.prop}: ${rule.value} } draws an underline under a link with a border; instead: no line (the foundation draws a link's hover as its chip)`, `${rule.prop}|border`);
      }

      // link-cover: a link stretched over its box (a ::before or ::after on a
      // link, absolute, all four sides 0) needs a z-index. Without one it is
      // painted in tree order, so a later sibling that is a stacking context
      // (a mask, transform, opacity, filter: a scroll view's fade) paints over
      // it and takes the press, and the text under it stays selectable.
      const covers = subjects.filter((x) => /::?(before|after)\b/.test(x) && LINK.test(x.replace(/::?(before|after)\b.*$/, '')));
      if (covers.length && pos === 'absolute' && !decls.some((d) => d.prop === 'z-index')) {
        const at = (side) => decls.some((d) => d.prop === side && /^0(px|rem)?$/.test(d.value.trim()));
        const inset = decls.find((d) => d.prop === 'inset' && words(d.value).every((w) => /^0(px|rem)?$/.test(w)));
        if (inset || ['top', 'right', 'bottom', 'left'].every(at)) {
          hit('link-cover', (inset ?? decls.find((d) => d.prop === 'position')).line, `${r.sel} stretches a link over its box with no z-index, so a later sibling that is a stacking context (a .card-body or .scroll fade mask, a transform, an opacity) paints over it and takes the press; instead: z-index: 1, and z-index: 2 on what must stay pressable above the cover`, 'cover|z');
        }
      }

      // animate-out: an entrance with no exit for the same element.
      const enter = entrance(r);
      if (enter && !sels.some((x) => EXIT_STATE.test(x)) && !sels.every((x) => hasExit(x))) {
        hit('animate-out', enter.line, `${r.sel} { ${enter.prop}: ${enter.value} } animates in but nothing in this file animates ${classesOf(r.sel)[0] ? '.' + classesOf(r.sel)[0] : 'it'} out; instead: a leaving state (.leaving, [data-state='closed'] or :not([open])) with the reverse movement on the same duration and easing tokens, removed once it has finished`, 'enter');
      }

      // animate-cutoff: the closed state of something that animates is
      // display: none, which removes the box on the same frame and cuts the
      // exit off. Instead: visibility: hidden and opacity: 0, with the
      // visibility transition delayed to the end of the exit.
      const closers = /prefers-reduced-motion/.test(r.media ?? '') ? [] : sels.filter((x) => EXIT_STATE.test(x) && classesOf(x).some((c) => animated.has(c)));
      if (closers.length) {
        const closed = closers[0].trim();
        const gone = decls.find((d) => d.prop === 'display' && d.value.trim() === 'none');
        const seen = decls.find((d) => d.prop === 'visibility' && /^(hidden|collapse)$/.test(d.value.trim()));
        const cls = new Set(classesOf(closed));
        const moves = f.rules.filter((x) => x.sel && !/prefers-reduced-motion/.test(x.media ?? '') && splitTop(x.sel).some((y) => classesOf(y).some((c) => cls.has(c))))
          .flatMap((x) => x.decls.filter((d) => !d.ignored && /^transition(-property|-behavior)?$/.test(d.prop) && !/^(none|0(ms|s)?)$/.test(d.value.trim())));
        const exitAnim = f.rules.some((x) => x.sel && splitTop(x.sel).some((y) => EXIT_STATE.test(y) && classesOf(y).some((c) => cls.has(c))) && x.decls.some((d) => /^animation(-name)?$/.test(d.prop) && !/^none\b/.test(d.value.trim())));
        if (gone) hit('animate-cutoff', gone.line, `${closed} { display: none } removes the box the moment it closes, so its exit animation never plays; instead: opacity: 0 and visibility: hidden, with transition: opacity var(--duration-base) var(--ease-out), visibility 0s linear var(--duration-base)`, 'cutoff');
        else if (seen && moves.length && !moves.some((d) => /\b(visibility|all)\b|allow-discrete/.test(d.value))) hit('animate-cutoff', seen.line, `${closed} { visibility: hidden } flips on the first frame because no transition covers visibility, so the opacity exit is cut off; instead: add visibility 0s linear var(--duration-base) to the transition`, 'cutoff-visibility');
      }

      // interaction-states: no bare :focus, no outline for focus, hover
      // paired with focus-visible, and hover/active guarded when disabled.
      states(r, sels, decls, hit);
    }
  }
  return out;
}

// link-underline's fix: the declaration goes, and the whole rule when it was all it held.
function underlineFix(src, r, decls, d) {
  if (src.slice(d.vstart, d.vend) !== d.value) return null;
  if (r.decls.length === 1 && r.end != null && !r.ignore) {
    let s = r.start, e = r.end;
    const ls = src.lastIndexOf('\n', s - 1) + 1;
    if (/^\s*$/.test(src.slice(ls, s))) s = ls;
    if (src[e] === '\n') e++;
    return [{ start: s, end: e, text: '', from: src.slice(s, e) }];
  }
  return [removeDecl(src, d)];
}

// The edit that removes one declaration, its `;` and its line when it has one to itself.
function removeDecl(src, d) {
  let start = d.pstart, end = d.vend;
  while (/[ \t]/.test(src[end] ?? '')) end++;
  if (src[end] === ';') end++;
  const ls = src.lastIndexOf('\n', start - 1) + 1;
  const le = src.indexOf('\n', end);
  if (/^\s*$/.test(src.slice(ls, start)) && /^\s*$/.test(src.slice(end, le < 0 ? src.length : le))) { start = ls; end = le < 0 ? src.length : le + 1; }
  else while (/[ \t]/.test(src[end] ?? '')) end++;
  return { start, end, text: '', from: src.slice(start, end) };
}

// sibling-margin's fix, only where the CSS alone settles it: `P > * + *`
// (or `P > x + x`, `P > *:not(:first-child)`) where P is a flex or grid
// container in the same file and context, the margin runs along P's main
// axis, and P has no gap yet. The margin goes; P gets it as a gap.
function gapFix(model, f, src, r, sel, d) {
  const m = /^(.+?)\s*>\s*(\*|[\w.-]+)\s*(?:\+\s*\2|:not\(\s*:first-child\s*\))$/.exec(sel);
  if (!m || r.decls.some((x) => x.prop.startsWith('margin') && x !== d)) return null;
  const parent = f.rules.find((x) => x !== r && x.sel?.trim() === m[1].trim() && (x.media ?? null) === (r.media ?? null) && x.end != null);
  if (!parent) return null;
  const pd = (p) => [...parent.decls].reverse().find((x) => x.prop === p)?.value.trim();
  const display = pd('display') ?? '';
  if (!/^(inline-)?(flex|grid)$/.test(display) || pd('gap') || pd('row-gap') || pd('column-gap')) return null;
  const column = /grid/.test(display) ? !/column/.test(pd('grid-auto-flow') ?? '') : /^column/.test(pd('flex-direction') ?? '');
  const along = column ? /^margin-(top|block-start)$/ : /^margin-(left|inline-start)$/;
  if (!along.test(d.prop) || words(d.value).length !== 1) return null;
  const last = parent.decls[parent.decls.length - 1];
  let at = last.vend;
  while (/[ \t]/.test(src[at] ?? '')) at++;
  const semi = src[at] === ';';
  if (semi) at++;
  const lineStart = src.lastIndexOf('\n', last.pstart - 1) + 1;
  const indent = /^[ \t]*/.exec(src.slice(lineStart))[0];
  const ownLine = /^\s*$/.test(src.slice(lineStart, last.pstart)) && src[at] === '\n';
  const text = `${semi ? '' : ';'}${ownLine ? `\n${indent}` : ' '}gap: ${d.value.trim()};`;
  const edits = [{ start: at, end: at, text, from: '', line: last.line }];
  // The whole rule goes when the margin was all it held.
  const only = r.decls.length === 1 && r.end != null && !r.ignore;
  if (only) {
    let s = r.start, e = r.end;
    const ls = src.lastIndexOf('\n', s - 1) + 1;
    if (/^\s*$/.test(src.slice(ls, s))) s = ls;
    if (src[e] === '\n') e++;
    edits.push({ start: s, end: e, text: '', from: src.slice(s, e) });
  } else edits.push(removeDecl(src, d));
  return edits;
}
