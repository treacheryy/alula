import { call, listen } from '../lib/api.ts'
import { copy, host } from '../lib/host.svelte.ts'
import { cfg, readWallpaper } from '../lib/settings.svelte.ts'
import type { Item, Source, Swatch } from '../lib/types.ts'
import { COLOURS, picture, search, sorted, SORTS, type Picture, type Wall } from '../lib/walls.ts'

let all: Picture[] = $state.raw([])
/** Files that still have to be read. */
let left = $state(0)
let folder = $state('')
let seed = $state.raw(0)

async function start() {
  const list = async () => (all = (await call<Wall[]>('walls_list')).map(picture))
  await listen<number>('walls', (n) => {
    left = n
    void list()
  })
  await list()
}

async function set(p: Picture, here = false) {
  await call('wall_set', { path: p.path, here })
  // Windows needs a moment to convert it.
  if (cfg.now.look.theme === 'wallpaper') setTimeout(() => void readWallpaper(), 1500)
}

const words = () => host.query.slice(cfg.now.prefixes.wallpapers.length).split(/\s+/).filter(Boolean)

/** Adds the word to the search, or takes it out again. */
function toggle(word: string) {
  const now = words()
  const next = now.includes(word) ? now.filter((w) => w !== word) : [...now, word]
  host.query = cfg.now.prefixes.wallpapers + next.join(' ')
}

const toItem = (p: Picture): Item => ({
  id: `wall:${p.id}`,
  title: p.name,
  subtitle: `${p.width} × ${p.height}`,
  icon: `wall:${p.id}`,
  tint: p.tint,
  kind: 'Wallpaper',
  fleeting: true,
  actions: [
    { label: 'Set', symbol: 'desktop_windows', run: () => set(p) },
    { label: 'Try', key: 'Shift+Enter', symbol: 'play_arrow', stay: true, run: () => set(p) },
    { label: 'This screen only', key: 'Ctrl+Enter', symbol: 'desktop_windows', run: () => set(p, true) },
    { label: 'Similar colours', key: 'Ctrl+S', symbol: 'palette', stay: true, run: () => void (host.query = cfg.now.prefixes.wallpapers + p.tint) },
    { label: 'Show in folder', key: 'Ctrl+O', run: () => call('reveal', { path: p.path }) },
    { label: 'Copy path', key: 'Ctrl+Shift+C', stay: true, run: () => copy(p.path) },
  ],
})

const items = new WeakMap<Picture, Item>()
const itemOf = (p: Picture) => items.get(p) ?? items.set(p, toItem(p)).get(p)!

const brush = globalThis.document?.createElement('canvas').getContext('2d')

/** navy, salmon and the other names CSS has. */
function css(word: string): string | null {
  if (!brush || !CSS.supports('color', word)) return null
  brush.fillStyle = word
  return String(brush.fillStyle)
}

export const wallpapers: Source = {
  id: 'wallpapers',
  name: 'Wallpapers',
  symbol: 'image',
  start,
  get grid() {
    const { columns, rows, width } = cfg.now.wallpapers
    return { columns, rows, width, ratio: 16 / 9 }
  },
  get tabs() {
    const orders = Object.entries(SORTS).map(([id, { name }]) => ({ id, name }))
    if (words().length) return [{ id: '', name: 'Best match' }, ...orders]
    return orders.map((o) => (o.id === cfg.now.wallpapers.sort ? { ...o, id: '' } : o))
  },
  get swatches(): Swatch[] {
    const now = words()
    return Object.entries(COLOURS).map(([name, { shown }]) => ({ name, colour: shown, on: now.includes(name), run: () => toggle(name) }))
  },
  get note() {
    if (left) return `Reading ${left} pictures`
    return all.length ? '' : `No pictures in ${folder}`
  },
  find(text, tab) {
    // Sorted first, so equally good matches keep the order.
    const list = sorted(all, tab || cfg.now.wallpapers.sort, seed)
    const found = text ? search(list, text, css) : list
    return (text && tab ? sorted(found, tab, seed) : found).map(itemOf)
  },
  async load(text, tab) {
    if (tab === 'shuffle') seed = Math.random()
    if (!text) {
      folder = await call<string>('walls_folder', { create: false })
      void call('walls_scan')
    }
    return []
  },
}

export async function randomWallpaper() {
  const others = all.filter((p) => p.path !== localStorage.getItem('last-wallpaper'))
  const pick = others[Math.floor(Math.random() * others.length)]
  if (!pick) throw new Error('There are no wallpapers yet')
  localStorage.setItem('last-wallpaper', pick.path)
  await set(pick)
}
