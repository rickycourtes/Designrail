// Types for foundation.js, so TypeScript projects import it without a shim.
export function dropdowns(root?: Document | Element): void;
export function toast(message: string, options?: { action?: { label: string; onClick: () => void }; timeout?: number }): () => void;
export function scrollInsets(root?: Document | Element, options?: { warn?: boolean }): { el: Element; axis: 'x' | 'y'; side: 'left' | 'right' | 'top' | 'bottom'; by: Element; px: number; what: 'padding' | 'margin' }[];
export function bleeds(root?: Document | Element, options?: { warn?: boolean }): { el: Element; left: number; right: number; by: number }[];
export function links(root?: Document | Element, options?: { warn?: boolean }): { el: Element; why: 'underline' | 'full-width' }[];
export function tips(root?: Document | Element, options?: { titles?: boolean }): void;
export function copyCode(root?: Document | Element): void;
export function cardLinks(root?: Document | Element): void;
export function start(options?: { root?: Document | Element; checks?: boolean }): void;
