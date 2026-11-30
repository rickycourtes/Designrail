// Types for foundation.js, so TypeScript projects import it without a shim.
export function dropdowns(root?: Document | Element): void;
export function toast(message: string, options?: { action?: { label: string; onClick: () => void }; timeout?: number }): () => void;
export function tips(root?: Document | Element, options?: { titles?: boolean }): void;
