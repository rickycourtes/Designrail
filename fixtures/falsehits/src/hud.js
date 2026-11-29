const tok = (name) => getComputedStyle(document.documentElement).getPropertyValue(name);
export const glow = () => getComputedStyle(document.body).getPropertyValue('--hud-glow');
export const fade = () => tok("--fade-line-top");
export function set(el) { el.style.setProperty('--hud-x', '4px'); }
