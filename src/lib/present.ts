import type { Item, Outcome, Page } from './types.ts'

/** Whether an action returned a list or a page. The result of `exec` is neither. */
export const shown = (out: Outcome): out is Item[] | Page => Array.isArray(out) || (typeof out === 'object' && out !== null && ('mount' in out || 'html' in out))
