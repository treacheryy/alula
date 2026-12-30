import { answer, everything, everythingLate, files, pool, shell, web } from '../lib/catalog.svelte.ts'
import type { Source } from '../lib/types.ts'
import { clipboard } from './clipboard.ts'
import { emoji } from './emoji.svelte.ts'
import { wallpapers } from './wallpapers.svelte.ts'

const list: Source[] = [
  { id: 'search', name: 'Search', symbol: 'search', find: everything, load: everythingLate },
  { id: 'apps', name: 'Apps', symbol: 'apps', find: pool('apps') },
  { id: 'actions', name: 'Actions', symbol: 'manufacturing', find: pool('actions') },
  { id: 'windows', name: 'Windows', symbol: 'select_window', find: pool('windows') },
  { id: 'snippets', name: 'Snippets', symbol: 'short_text', find: pool('snippets') },
  { id: 'files', name: 'Files', symbol: 'draft', load: (text) => files(text) },
  { id: 'calc', name: 'Calculator', symbol: 'calculate', load: answer },
  { id: 'shell', name: 'Command line', symbol: 'terminal', find: shell },
  { id: 'web', name: 'Web search', symbol: 'travel_explore', find: web },
]

export const SOURCES: Record<string, Source> = Object.fromEntries(list.map((s) => [s.id, s]))

/** Off until `modules` in config.js names them. */
export const MODULES: Record<string, Source> = { clipboard, emoji, wallpapers }
