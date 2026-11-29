// One file → what designrail needs from it: style rules with value offsets,
// custom-property uses, Tailwind arbitrary values and markup fingerprints.
// Pure (text in, data out), so it runs the same in a worker or the main thread.
import { parseCss, lineStarts } from './css.js';
import { kebab } from './values.js';
import { markupTrees } from './markup.js';

export const CSS_EXT = /\.(css|scss|less|pcss|postcss)$/;
export const SFC_EXT = /\.(vue|svelte|astro|html?)$/;
export const JS_EXT = /\.(m?[jt]sx?|cjs)$/;
export const ALL_EXT = /\.(css|scss|less|pcss|postcss|vue|svelte|astro|html?|m?[jt]sx?|cjs)$/;

const lineAt = (starts, i) => {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= i) lo = mid; else hi = mid - 1; }
  return lo + 1;
};

// Template interpolations `${…}` become same-length filler so offsets hold.
function fillInterpolations(s) {
  let out = '', i = 0;
  while (i < s.length) {
    if (s[i] === '$' && s[i + 1] === '{') {
      let d = 0, j = i + 1;
      for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) break; }
      out += 'x'.repeat(j + 1 - i).replace(/x/g, (c, k) => (s[i + k] === '\n' ? '\n' : 'x'));
      i = j + 1;
    } else out += s[i++];
  }
  return out;
}

// CSS property names written camelCase in JS style objects.
const JS_PROPS = /^(color|background|backgroundColor|border|borderColor|border(Top|Right|Bottom|Left)(Color)?|borderRadius|border(Top|Bottom)(Left|Right)Radius|outline|outlineColor|fill|stroke|boxShadow|textShadow|margin|marginTop|marginRight|marginBottom|marginLeft|marginInline|marginBlock|padding|paddingTop|paddingRight|paddingBottom|paddingLeft|paddingInline|paddingBlock|gap|rowGap|columnGap|top|right|bottom|left|inset|fontSize|fontWeight|fontFamily|lineHeight|letterSpacing|zIndex)$/;
const UNITLESS = /^(fontWeight|lineHeight|zIndex)$/;

// Tailwind arbitrary values: p-[13px], bg-[#fafafa], rounded-[6px], text-[15px].
const TW = /(?<![\w-])(-?)(p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|inset|top|right|bottom|left|rounded(?:-[trblse]{1,2})?|text|bg|border(?:-[trblxy])?|outline|ring|fill|stroke|shadow|z|leading|tracking|font|w|h|min-w|min-h|max-w|max-h|size|duration)-\[([^\]\s'"`]+)\]/g;
const TW_PROP = (u, v) => {
  const isColor = /^(#|rgb|hsl|oklch|oklab)/.test(v);
  if (/^p[xytrblse]?$/.test(u)) return 'padding';
  if (/^m[xytrblse]?$/.test(u)) return 'margin';
  if (/^(gap|space)/.test(u)) return 'gap';
  if (/^(inset|top|right|bottom|left)$/.test(u)) return u === 'inset' ? 'inset' : u;
  if (u.startsWith('rounded')) return 'border-radius';
  if (u === 'text') return isColor ? 'color' : 'font-size';
  if (u === 'bg') return 'background-color';
  if (u.startsWith('border')) return isColor ? 'border-color' : 'border-width';
  if (u === 'outline' || u === 'ring') return isColor ? 'outline-color' : 'outline-width';
  if (u === 'fill' || u === 'stroke') return u;
  if (u === 'shadow') return 'box-shadow';
  if (u === 'z') return 'z-index';
  if (u === 'leading') return 'line-height';
  if (u === 'tracking') return 'letter-spacing';
  if (u === 'font') return /^\d+$/.test(v) ? 'font-weight' : 'font-family';
  if (u === 'duration') return 'transition-duration';
  return { w: 'width', h: 'height', 'min-w': 'min-width', 'min-h': 'min-height', 'max-w': 'max-width', 'max-h': 'max-height', size: 'width' }[u];
};

// Everything outside <script> blanked, offsets kept.
function onlyScripts(text) {
  const out = text.replace(/[^\n]/g, ' ').split('');
  for (const m of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    const s = m.index + m[0].indexOf('>') + 1;
    for (let i = 0; i < m[1].length; i++) out[s + i] = m[1][i];
  }
  return out.join('');
}

export function analyze(path, text) {
  const starts = lineStarts(text);
  const rules = [];
  const add = (r, origin) => { for (const x of r.rules) { x.origin = origin; rules.push(x); } };

  if (CSS_EXT.test(path)) add(parseCss(text, { starts, lineComments: /\.(scss|less)$/.test(path) }), 'css');

  if (SFC_EXT.test(path)) {
    for (const m of text.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi)) {
      const base = m.index + m[0].indexOf('>') + 1;
      add(parseCss(m[2], { base, starts, lineComments: /lang=["'](scss|less)/.test(m[1]) }), 'style');
    }
    for (const m of text.matchAll(/\sstyle=(["'])([^"']*)\1/gi)) {
      if (/[{}]/.test(m[2])) continue;
      const base = m.index + m[0].indexOf(m[1]) + 1;
      add(parseCss(m[2], { base, starts, inline: `style@${lineAt(starts, m.index)}` }), 'inline');
    }
  }

  const script = JS_EXT.test(path) ? text : SFC_EXT.test(path) ? onlyScripts(text) : '';
  if (script) {
    // css`…`, styled.x`…`, styled(X)`…`, createGlobalStyle`…`, keyframes`…`
    for (const m of script.matchAll(/\b(css|styled(?:\.\w+|\([^()]*\))(?:\.attrs\([^)]*\))?|createGlobalStyle|injectGlobal|keyframes)\s*`/g)) {
      const s = m.index + m[0].length;
      let e = s;
      for (; e < script.length; e++) { if (script[e] === '\\') e++; else if (script[e] === '`') break; else if (script[e] === '$' && script[e + 1] === '{') { let d = 0; for (e++; e < script.length; e++) { if (script[e] === '{') d++; else if (script[e] === '}' && --d === 0) break; } } }
      const body = fillInterpolations(text.slice(s, e));
      add(parseCss(body, { base: s, starts, inline: `${m[1].split(/[.(]/)[0]}@${lineAt(starts, m.index)}` }), 'css-in-js');
    }
    // Inline style objects: style={{ … }}, sx={{ … }}, Object.assign(el.style, { … }),
    // and el.style.prop = '…'. Known CSS props only, so config objects stay out.
    const decls = [];
    const prop = (name, raw, numeric, at, vstart) => {
      if (!JS_PROPS.test(name) || (numeric && Number(raw) === 0)) return;
      const value = numeric && !UNITLESS.test(name) ? `${raw}px` : raw;
      decls.push({ prop: kebab(name), value, line: lineAt(starts, at), vstart, vend: vstart + raw.length, js: numeric ? 'number' : 'string' });
    };
    for (const m of script.matchAll(/\b(?:style|sx)\s*=\s*\{\{|Object\.assign\(\s*[\w.$]*\.style\s*,\s*\{/g)) {
      const s = m.index + m[0].length;
      let d = 1, e = s;
      for (; e < script.length && d; e++) { if (script[e] === '{') d++; else if (script[e] === '}') d--; }
      const body = script.slice(s, e - 1);
      for (const p of body.matchAll(/(?<![\w$.])([a-zA-Z]+)\s*:\s*(?:(['"])([^'"\n]*)\2|(-?\d+\.?\d*)(?![\w.]))/g)) {
        const numeric = p[4] !== undefined, raw = p[3] ?? p[4];
        const at = s + p.index;
        prop(p[1], raw, numeric, at, at + p[0].length - (numeric ? raw.length : raw.length + 1));
      }
    }
    for (const m of script.matchAll(/\.style\.([a-zA-Z]+)\s*=\s*(['"])([^'"\n]*)\2/g)) {
      prop(m[1], m[3], false, m.index, m.index + m[0].length - m[3].length - 1);
    }
    if (decls.length) rules.push({ sel: 'style object', media: null, line: decls[0].line, decls, origin: 'js-object' });
  }

  // Tailwind arbitrary values anywhere a class list can be.
  if (!CSS_EXT.test(path)) {
    const decls = [];
    for (const m of text.matchAll(TW)) {
      const prop = TW_PROP(m[2], m[3]);
      if (!prop) continue;
      const vstart = m.index + m[0].length - 1 - m[3].length;
      decls.push({ prop, value: m[3].replace(/_/g, ' '), line: lineAt(starts, m.index), vstart, vend: vstart + m[3].length, tw: true });
    }
    if (decls.length) rules.push({ sel: 'tailwind', media: null, line: decls[0].line, decls, origin: 'tailwind' });
  }

  // Custom properties read, and set at runtime (setProperty / style vars).
  const uses = [];
  for (const m of text.matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) uses.push([m[1], lineAt(starts, m.index), m[2] ? 1 : 0]);
  const setters = [...script.matchAll(/(?:setProperty|style\.setProperty|live)\(\s*[^,]*?['"](--[\w-]+)['"]/g), ...script.matchAll(/['"](--[\w-]+)['"]\s*:/g)];
  const runtime = [...new Set(setters.map((m) => m[1]))];
  // A quoted name script reads (getPropertyValue('--x'), tok('--x')) is a use:
  // it keeps the token off `unused`, and like a var() in JS never fails
  // unresolved or primitive-direct (the 4th field marks it).
  const set = new Set(setters.map((m) => m.index + m[0].lastIndexOf(m[1]) - 1));
  for (const m of script.matchAll(/(['"`])(--[\w-]+)\1(?!\s*:)/g)) if (!set.has(m.index)) uses.push([m[2], lineAt(starts, m.index), 0, 1]);

  const trees = SFC_EXT.test(path) || /\.[jt]sx$/.test(path) || (JS_EXT.test(path) && /<[A-Za-z][\w.]*[\s>/]/.test(text) && /return\s*\(?\s*</.test(text))
    ? markupTrees(text, starts, path) : [];

  return { rules, uses, runtime, trees };
}
