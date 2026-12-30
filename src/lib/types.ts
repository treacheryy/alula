import type { Motion } from './motion.ts'
import type { SymbolName } from '../ui/Glyph.svelte'

export type Link = { key: string; name: string; url: string }
export type Snippet = { key: string; name: string; text: string }

/**
 * Pixels. label: 0 hides section names, image: 0 keeps image clips at row height.
 * Results scroll past max, window is the width of an overview thumbnail.
 */
export type Sizes = { row: number; gap: number; label: number; cell: number; image: number; icon: number; max: number; window: number }

export type Settings = {
  style: string
  /** The ones in MODULES that are on. */
  modules: string[]
  look: {
    theme: string | Partial<Theme> | [string, string]
    accent: string
    palette: string
    font: string
    placeholder: string
    scale: number
    width: number
    /** Or fractions of the free space, across and down. */
    place: 'upper' | 'center' | 'top' | [number, number]
    monitor: 'cursor' | 'active' | 'primary' | number
    glass: number
    icons: 'sharp' | 'rounded'
    ripple: boolean
    sizes: Sizes
  }
  /** Group name to its parts and subgroups. */
  layout: Record<string, string[]>
  shapes: Record<string, string>
  search: string[]
  home: string[]
  grids: string[]
  views: string[]
  prefixes: Record<string, string>
  /** See trigger() for the values. */
  hotkeys: Record<string, string | null | (() => unknown)>
  keys: Record<string, string | null | ((at: { item?: Item; query: string; source: string }) => unknown)>
  motion: Motion
  clipboard: { on: boolean; images: boolean; ocr: boolean; keep: number; days: number; ignore: string[] }
  emoji: { tone: number; art: 'twemoji' | 'system' }
  files: { on: boolean; roots: string[]; skip: string[] }
  /** width is the width of the launcher while they are open. */
  wallpapers: { folders: string[]; columns: number; rows: number; width: number; sort: string; fit: string }
  links: Link[]
  snippets: Snippet[]
  aliases: Record<string, string>
  pins: string[]
  hidden: string[]
  /** How many of each are listed. */
  limits: { results: number; recent: number; windows: number; files: number; clips: number; emoji: number }
  general: { autostart: boolean; hideOnBlur: boolean; toast: number; shell: string; editor: string }
}

type Loose<T> = T extends unknown[] | ((...args: any[]) => unknown) ? T : T extends object ? { [K in keyof T]?: Loose<T[K]> } : T
export type Config = Loose<Settings>
export type Style = { extends?: string; config?: Config; css?: string }

export type Page = { title?: string; html?: string; mount?: (el: HTMLElement) => void | (() => void) }
export type Outcome = void | string | Item[] | Page

export type Action = {
  label: string
  key?: string
  symbol?: SymbolName
  /** Button text for the second press. */
  confirm?: string
  /** Don't close afterwards. */
  stay?: boolean
  run: () => Outcome | Promise<Outcome>
}

export type Item = {
  id: string
  title: string
  subtitle?: string
  /** Emoji, symbol:<name>, image URL, #colour, app:<id>, file:<path>, clip:<id>, emoji:<file>, wall:<id> or zone:<x,y,w,h>. */
  icon?: string
  /** Colour in place of a picture that's still loading. */
  tint?: string
  kind?: string
  group?: string
  keywords?: string
  /** Big text, for the calculator. */
  big?: string
  hits?: number[]
  score?: number
  /** Default 0, higher comes first. */
  rank?: number
  /** Columns in a grid. */
  span?: number
  /** Keep out of recents. */
  fleeting?: boolean
  clip?: Clip
  preview?: (el: HTMLElement) => void | (() => void)
  actions: Action[]
}

export type Clip = {
  id: number
  kind: 'text' | 'link' | 'color' | 'image' | 'files'
  text: string
  length: number
  rich: boolean
  width: number
  height: number
  app: string
  app_path: string
  pinned: boolean
  at: number
  ocr: string
}

export type Tab = { id: string; name: string }
export type Swatch = { name: string; colour: string; on: boolean; run: () => void }

/** A source whose prefix starts the query is searched alone. */
export type Source = {
  id: string
  name: string
  symbol: SymbolName
  /** Runs once, when its module is turned on. */
  start?: () => Promise<void>
  tabs?: Tab[]
  /** Colour buttons after the tabs. */
  swatches?: Swatch[]
  /** Size of its grid, if it's in `grids`. width is for the whole launcher, ratio is width by height of a cell. */
  grid?: { columns: number; rows: number; width?: number; ratio?: number }
  /** Said when the list is empty, or next to the tabs. */
  note?: string
  find?: (text: string, tab: string) => Item[]
  load?: (text: string, tab: string) => Promise<Item[]>
}

export type Theme = {
  name?: string
  scheme: 'dark' | 'light'
  bg: string
  text: string
  accent: string
  /** Seed for Material You colours. */
  seed?: string
}
