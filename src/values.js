// Values: find every design literal in a declaration and say what it is.
// Pure: no fs. Colours normalise to #rrggbb(aa) and carry OKLab for distance.

const NAMED = Object.fromEntries(
  ('aliceblue:f0f8ff antiquewhite:faebd7 aqua:00ffff aquamarine:7fffd4 azure:f0ffff beige:f5f5dc bisque:ffe4c4 ' +
    'black:000000 blanchedalmond:ffebcd blue:0000ff blueviolet:8a2be2 brown:a52a2a burlywood:deb887 cadetblue:5f9ea0 ' +
    'chartreuse:7fff00 chocolate:d2691e coral:ff7f50 cornflowerblue:6495ed cornsilk:fff8dc crimson:dc143c cyan:00ffff ' +
    'darkblue:00008b darkcyan:008b8b darkgoldenrod:b8860b darkgray:a9a9a9 darkgreen:006400 darkgrey:a9a9a9 ' +
    'darkkhaki:bdb76b darkmagenta:8b008b darkolivegreen:556b2f darkorange:ff8c00 darkorchid:9932cc darkred:8b0000 ' +
    'darksalmon:e9967a darkseagreen:8fbc8f darkslateblue:483d8b darkslategray:2f4f4f darkslategrey:2f4f4f ' +
    'darkturquoise:00ced1 darkviolet:9400d3 deeppink:ff1493 deepskyblue:00bfff dimgray:696969 dimgrey:696969 ' +
    'dodgerblue:1e90ff firebrick:b22222 floralwhite:fffaf0 forestgreen:228b22 fuchsia:ff00ff gainsboro:dcdcdc ' +
    'ghostwhite:f8f8ff gold:ffd700 goldenrod:daa520 gray:808080 green:008000 greenyellow:adff2f grey:808080 ' +
    'honeydew:f0fff0 hotpink:ff69b4 indianred:cd5c5c indigo:4b0082 ivory:fffff0 khaki:f0e68c lavender:e6e6fa ' +
    'lavenderblush:fff0f5 lawngreen:7cfc00 lemonchiffon:fffacd lightblue:add8e6 lightcoral:f08080 lightcyan:e0ffff ' +
    'lightgoldenrodyellow:fafad2 lightgray:d3d3d3 lightgreen:90ee90 lightgrey:d3d3d3 lightpink:ffb6c1 ' +
    'lightsalmon:ffa07a lightseagreen:20b2aa lightskyblue:87cefa lightslategray:778899 lightslategrey:778899 ' +
    'lightsteelblue:b0c4de lightyellow:ffffe0 lime:00ff00 limegreen:32cd32 linen:faf0e6 magenta:ff00ff maroon:800000 ' +
    'mediumaquamarine:66cdaa mediumblue:0000cd mediumorchid:ba55d3 mediumpurple:9370db mediumseagreen:3cb371 ' +
    'mediumslateblue:7b68ee mediumspringgreen:00fa9a mediumturquoise:48d1cc mediumvioletred:c71585 ' +
    'midnightblue:191970 mintcream:f5fffa mistyrose:ffe4e1 moccasin:ffe4b5 navajowhite:ffdead navy:000080 ' +
    'oldlace:fdf5e6 olive:808000 olivedrab:6b8e23 orange:ffa500 orangered:ff4500 orchid:da70d6 palegoldenrod:eee8aa ' +
    'palegreen:98fb98 paleturquoise:afeeee palevioletred:db7093 papayawhip:ffefd5 peachpuff:ffdab9 peru:cd853f ' +
    'pink:ffc0cb plum:dda0dd powderblue:b0e0e6 purple:800080 rebeccapurple:663399 red:ff0000 rosybrown:bc8f8f ' +
    'royalblue:4169e1 saddlebrown:8b4513 salmon:fa8072 sandybrown:f4a460 seagreen:2e8b57 seashell:fff5ee ' +
    'sienna:a0522d silver:c0c0c0 skyblue:87ceeb slateblue:6a5acd slategray:708090 slategrey:708090 snow:fffafa ' +
    'springgreen:00ff7f steelblue:4682b4 tan:d2b48c teal:008080 thistle:d8bfd8 tomato:ff6347 turquoise:40e0d0 ' +
    'violet:ee82ee wheat:f5deb3 white:ffffff whitesmoke:f5f5f5 yellow:ffff00 yellowgreen:9acd32')
    .split(' ').map((p) => p.split(':')));

// Properties whose values may hold a colour.
export const COLOR_PROP = /^(color|background(-color|-image)?|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|outline(-color)?|fill|stroke|(box|text)-shadow|caret-color|accent-color|text-decoration(-color)?|column-rule(-color)?|stop-color|flood-color|lighting-color|--[\w-]+)$/;

// Which scale a length belongs to, by property.
const LENGTH_CAT = [
  [/^(margin|padding|scroll-margin|scroll-padding)(-(top|right|bottom|left|block|inline)(-(start|end))?)?$|^(gap|row-gap|column-gap|grid-gap|grid-row-gap|grid-column-gap)$|^(inset(-(block|inline)(-(start|end))?)?|top|right|bottom|left)$/, 'space'],
  [/^border(-(top|bottom)-(left|right)|-(start|end)-(start|end))?-radius$/, 'radius'],
  [/^font-size$|^font$/, 'font-size'],
  [/^letter-spacing$/, 'tracking'],
  [/^line-height$/, 'leading'],
  [/^(min-|max-)?(width|height|inline-size|block-size)$|^flex-basis$/, 'size'],
  [/^(border(-(top|right|bottom|left|block|inline))?(-width)?|outline(-width)?|outline-offset)$/, 'border-width'],
];

export function lengthCategory(prop) {
  for (const [re, cat] of LENGTH_CAT) if (re.test(prop)) return cat;
  return null;
}

// The scales designrail turns into tokens (others are reported, never tokenised).
export const SCALES = ['space', 'radius', 'font-size'];

export const kebab = (p) => p.startsWith('--') ? p : p.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()).replace(/^(webkit|moz|ms)-/, '-$1-');

// --- colour maths --------------------------------------------------------

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function rgbToOklab([r, g, b]) {
  const R = toLin(r), G = toLin(g), B = toLin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => clamp01(toGam(c)));
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
}

const num = (s, scale = 1) => (s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s) / scale);
const hue = (s) => (s.endsWith('turn') ? parseFloat(s) * 360 : s.endsWith('rad') ? (parseFloat(s) * 180) / Math.PI : parseFloat(s));

// A CSS colour string → { hex, rgba:[r,g,b,a] 0..1 } or null.
export function parseColor(raw) {
  const s = raw.trim().toLowerCase();
  if (s[0] === '#') {
    let h = s.slice(1);
    if (!/^[0-9a-f]+$/.test(h) || ![3, 4, 6, 8].includes(h.length)) return null;
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    const v = h.match(/../g).map((x) => parseInt(x, 16) / 255);
    return make(v[0], v[1], v[2], v[3] ?? 1);
  }
  if (NAMED[s]) return parseColor('#' + NAMED[s]);
  const fn = /^(rgba?|hsla?|oklch|oklab)\(([^)]*)\)$/.exec(s);
  if (!fn) return null;
  const parts = fn[2].replace(/[,/]/g, ' ').trim().split(/\s+/);
  if (parts.length < 3 || parts.some((p) => p === 'none' || p.startsWith('var'))) return null;
  const alpha = parts[3] !== undefined ? num(parts[3]) : 1;
  if (fn[1].startsWith('rgb')) return make(...parts.slice(0, 3).map((p) => clamp01(num(p, 255))), alpha);
  if (fn[1].startsWith('hsl')) return make(...hslToRgb(hue(parts[0]), num(parts[1], 100), num(parts[2], 100)), alpha);
  const L = parts[0].endsWith('%') ? num(parts[0]) : parseFloat(parts[0]);
  if (fn[1] === 'oklab') return make(...oklabToRgb([L, num(parts[1], 1), num(parts[2], 1)]), alpha);
  const C = parts[1].endsWith('%') ? num(parts[1]) * 0.4 : parseFloat(parts[1]);
  const H = (hue(parts[2]) * Math.PI) / 180;
  return make(...oklabToRgb([L, C * Math.cos(H), C * Math.sin(H)]), alpha);
}

function make(r, g, b, a) {
  if ([r, g, b, a].some((x) => !Number.isFinite(x))) return null;
  const x = (v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0');
  const al = clamp01(a);
  return { hex: '#' + x(r) + x(g) + x(b) + (al < 1 ? x(al) : ''), rgba: [r, g, b, al] };
}

// Facts about a colour for naming and grouping: OKLab, lightness, chroma, hue.
export function colorFacts(hex) {
  const c = parseColor(hex);
  const lab = rgbToOklab(c.rgba);
  const C = Math.hypot(lab[1], lab[2]);
  const H = ((Math.atan2(lab[2], lab[1]) * 180) / Math.PI + 360) % 360;
  return { hex: c.hex, lab, alpha: c.rgba[3], L: lab[0], C, H };
}

// Perceptual distance (ΔE OK). ~0.02 is barely visible, alpha counts as much.
export function colorDistance(a, b) {
  const A = typeof a === 'string' ? colorFacts(a) : a;
  const B = typeof b === 'string' ? colorFacts(b) : b;
  return Math.hypot(A.lab[0] - B.lab[0], A.lab[1] - B.lab[1], A.lab[2] - B.lab[2], (A.alpha - B.alpha) * 0.5);
}

// --- finding literals ----------------------------------------------------

const blank = (s) => s.replace(/[^\n]/g, ' ');
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\([^()]*\)|\b[a-zA-Z]{3,20}\b/g;
const LEN_RE = /(?<![\w.#-])-?(?:\d+\.?\d*|\.\d+)(px|rem|em)\b/g;
const TIME_RE = /(?<![\w.#-])(?:\d+\.?\d*|\.\d+)(ms|s)\b/g;
const EASE_RE = /\b(?:cubic-bezier|steps)\([^()]*\)/g;

// Every literal in one declaration's value. Offsets are into `value`.
// → [{ kind: 'color'|'length'|'time'|'ease'|'font'|'weight'|'shadow'|'z'|'leading', cat, raw, at, ... }]
export function literals(prop, value) {
  const out = [];
  if (/^\s*var\(\s*--[\w-]+\s*\)\s*$/.test(value)) return out;
  // Ignore url() contents and the names inside var(); keep var() fallbacks.
  const v = value.replace(/url\([^)]*\)/gi, blank).replace(/var\(\s*--[\w-]+/g, blank);
  if (COLOR_PROP.test(prop)) {
    for (const m of v.matchAll(COLOR_RE)) {
      const word = /^[a-zA-Z]+$/.test(m[0]);
      if (word && !NAMED[m[0].toLowerCase()]) continue;
      const c = parseColor(m[0]);
      if (c) out.push({ kind: 'color', cat: 'color', raw: m[0], at: m.index, hex: c.hex });
    }
  }
  const cat = lengthCategory(prop);
  if (cat || prop.startsWith('--')) {
    // In the `font` shorthand only the size counts, not the line height after `/`.
    const lv = prop === 'font' ? v.replace(/\/\s*[^\s]+/g, blank) : v;
    for (const m of lv.matchAll(LEN_RE)) {
      const n = parseFloat(m[0]);
      const px = m[1] === 'px' ? n : n * 16;
      // 0 and hairlines (≤2px: a rim, an optical nudge) are measurements, not scale steps.
      if ((cat === 'space' || cat === 'radius') && Math.abs(px) <= 2) continue;
      out.push({ kind: 'length', cat: cat ?? 'custom', raw: m[0], at: m.index, px, unit: m[1] });
    }
  }
  if (/^(transition|animation)(-duration|-delay)?$/.test(prop)) {
    for (const m of v.matchAll(TIME_RE)) out.push({ kind: 'time', cat: 'duration', raw: m[0], at: m.index, ms: m[1] === 's' ? parseFloat(m[0]) * 1000 : parseFloat(m[0]) });
  }
  if (/^(transition|animation)(-timing-function)?$/.test(prop)) {
    for (const m of v.matchAll(EASE_RE)) out.push({ kind: 'ease', cat: 'ease', raw: m[0], at: m.index });
  }
  const whole = value.trim();
  const at = value.indexOf(whole);
  if (prop === 'font-family' && !/var\(/.test(whole) && !/^(inherit|initial|unset)$/.test(whole)) out.push({ kind: 'font', cat: 'font', raw: whole, at });
  if (prop === 'font-weight') {
    const w = { normal: 400, bold: 700 }[whole] ?? (/^\d{3}$/.test(whole) ? Number(whole) : null);
    if (w) out.push({ kind: 'weight', cat: 'weight', raw: whole, at, n: w });
  }
  if (prop === 'line-height' && /^\d*\.?\d+$/.test(whole)) out.push({ kind: 'leading', cat: 'leading', raw: whole, at, n: parseFloat(whole) });
  if (prop === 'z-index' && /^-?\d+$/.test(whole)) out.push({ kind: 'z', cat: 'z', raw: whole, at, n: Number(whole) });
  if (/^box-shadow$/.test(prop) && !/var\(|^none$|inherit|initial/.test(whole)) out.push({ kind: 'shadow', cat: 'shadow', raw: whole, at, norm: normShadow(whole) });
  return out;
}

export function normShadow(s) {
  return s.replace(COLOR_RE, (m) => { const c = /^[a-zA-Z]+$/.test(m) && !NAMED[m.toLowerCase()] ? null : parseColor(m); return c ? c.hex : m; })
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

// One declaration's value as a comparable string: case, spacing and colour spelling folded.
export function normValue(value) {
  return value.trim().replace(/\s+/g, ' ').replace(/\s*([,/()])\s*/g, '$1').replace(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\([^()]*\)/g, (m) => parseColor(m)?.hex ?? m).toLowerCase();
}
