import type { Action } from '../lib/types.ts'
import type { SymbolName } from './Glyph.svelte'

const BY_LABEL: Record<string, SymbolName> = {
  Open: 'open_in_new',
  Run: 'play_arrow',
  Paste: 'content_paste',
  Copy: 'content_copy',
  'Copy path': 'content_copy',
  'Copy link': 'content_copy',
  'Show in folder': 'folder_open',
  'Run as administrator': 'shield_person',
  'Close window': 'close',
  Close: 'close',
  Pin: 'keep',
  Unpin: 'keep_off',
  Edit: 'edit',
  Delete: 'delete',
}

export const symbolFor = (a: Action): SymbolName => a.symbol ?? BY_LABEL[a.label] ?? 'chevron_right'
