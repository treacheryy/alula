import { fetch as nativeFetch } from '@tauri-apps/plugin-http'
import { STYLES } from '../styles/index.ts'
import { call, listen, native } from './api.ts'
import { scripted } from './catalog.svelte.ts'
import type { Curve } from './curve.ts'
import { loadEmoji } from './emoji.ts'
import { ask, copy, hooks, host, log, paste, report, toast, told } from './host.svelte.ts'
import { trigger } from './hotkeys.ts'
import { repairMotion, toCurve } from './motion.ts'
import { match } from './rank.ts'
import { cfg, merge, readWallpaper, registry, unknown } from './settings.svelte.ts'
import { colorForms, parseColor } from './text.ts'
import { isHex, THEMES } from './themes.ts'
import type { Action, Clip, Config, Item, Outcome, Source, Style, Theme } from './types.ts'
import { imageOf } from '../ui/images.ts'

type Hook = 'open' | 'close' | 'source' | 'query' | 'select' | 'run' | 'clip' | 'reload'
type ScriptItem = Omit<Item, 'id' | 'actions'> & { id?: string; run?: Action['run']; actions?: Action[] }
type Copied = Clip & { full: () => Promise<string> }
type ScriptSource = Partial<Pick<Source, 'name' | 'symbol' | 'button' | 'grid' | 'tabs' | 'head' | 'note'>> & {
  prefix?: string
  /** Groups to lay out differently while it's open. */
  layout?: Record<string, string[]>
  items?: (text: string, tab: string) => ScriptItem[] | Promise<ScriptItem[]>
}
/** Parts inside a row also get the item. */
export type PartFn = (el: HTMLElement, item?: Item) => void | (() => void)
type Filter = (items: Item[], query: string, source: string) => Item[]

let sources: Record<string, Partial<Source>> = $state.raw({})
export const scriptSources = {
  get now() {
    return sources
  },
}

let parts: Record<string, PartFn> = $state.raw({})
export const scriptParts = {
  get now() {
    return parts
  },
}

let filters: Filter[] = $state.raw([])
export const filtered: Filter = (items, query, source) => filters.reduce((list, fn) => fn(list, query, source), items)

const hookFns: Record<Hook, ((value: any) => void)[]> = { open: [], close: [], source: [], query: [], select: [], run: [], clip: [], reload: [] }
const copyFns: ((clip: Copied) => unknown)[] = []
let timers: ReturnType<typeof setInterval>[] = []

/** Picture in a folder a script asked for. colours: 0xRRGGBB and the share of the picture, largest first. */
type Picture = { id: string; path: string; width: number; height: number; size: number; at: number; colours: [number, number][] }
type Library = { list: Picture[]; left: number; refresh: () => Promise<void> }
let libraries: { folders: string[]; read: () => Promise<void>; own: Library }[] = []
const watchPictures = () => call('pictures_watch', { folders: libraries.flatMap((l) => l.folders) })

let recording = false

/** Reports errors in user code instead of throwing. */
function guard<T>(file: string, work: () => T | Promise<T>): Promise<T | undefined> {
  return Promise.resolve()
    .then(work)
    .catch((e) => {
      report(e, file)
      return undefined
    })
}

/** For code that has to answer at once. It may run inside a $derived, where state can't change. */
function guardNow<T>(file: string, work: () => T, or: T): T {
  try {
    return work()
  } catch (e) {
    queueMicrotask(() => report(e, file))
    return or
  }
}

export const fire = (hook: Hook, value?: unknown) => hookFns[hook].forEach((fn) => fn(value))

/** Fills in what scripts leave out. */
function asItem(raw: ScriptItem, id: string): Item {
  if (typeof raw?.title !== 'string') throw new Error('An item needs a title')
  const { run, ...item } = raw
  return { icon: 'symbol:extension', ...item, id, actions: run ? [{ label: 'Run', run }] : (raw.actions ?? []) }
}

const whole = (raw: ScriptItem): raw is Item => !!raw?.id && !!raw.actions && !raw.run

/** What an action returned, ready to show. */
export const tidy = (out: Exclude<Outcome, void | string>, title: string) =>
  Array.isArray(out) ? (out as ScriptItem[]).map((i, n) => (whole(i) ? i : { ...asItem(i, `code:${i.id ?? `${title}/${n}`}`), fleeting: true })) : out

/** plugins < config.js < alula.set() */
let layers: Record<'plugins' | 'config' | 'live', Config> = { plugins: {}, config: {}, live: {} }
/** Last config.js that ran. The one from an earlier start has lost its functions. */
let working: Config = JSON.parse(localStorage.getItem('config') ?? '{}')
const loading = new Set<string>()
/** Checked once everything has loaded, names can come from a later file. */
const unchecked: [file: string, value: Config][] = []
export const running = $state({ ready: false })

function check(file: string, value: Config) {
  const wrong = (what: string) => report(what, file)
  for (const path of unknown(value)) wrong(`there is no option ${path}`)
  if (value.style && !(value.style in { ...STYLES, ...registry.styles })) wrong(`there is no style "${value.style}"`)
  const themes = { ...THEMES, ...registry.themes, wallpaper: 0 }
  for (const name of [value.look?.theme].flat()) if (name && typeof name === 'string' && !(name in themes)) wrong(`there is no theme "${name}"`)
  repairMotion(value.motion, registry.curves, wrong)
}

/** While files are read again the old settings stay, otherwise colours flash. */
let held = false
const publish = () => (registry.overrides = merge(merge(layers.plugins, layers.config), layers.live))

function override(file: string, value: Config) {
  const layer = !loading.has(file) ? 'live' : file === 'config.js' ? 'config' : 'plugins'
  layers[layer] = merge(layers[layer], value)
  if (!loading.has('config.js') && !held) publish()
  if (loading.size) unchecked.push([file, value])
  else check(file, value)
}

function api(file: string) {
  const items = (out: ScriptItem[] | undefined, id: string) => (out ?? []).map((i, n) => ({ ...asItem(i, `code:${i.id ?? `${id}/${n}`}`), fleeting: true }))
  const safe = <T>(value: T, or: unknown): T => (typeof value === 'function' ? (((...args: unknown[]) => guardNow(file, () => value(...args), or)) as T) : value)
  return {
    command(raw: ScriptItem) {
      const item = asItem({ kind: 'Command', ...raw }, `code:${raw.id ?? `${file}/${raw.title}`}`)
      scripted.items = [...scripted.items.filter((i) => i.id !== item.id), item]
    },
    provider(fn: (query: string) => ScriptItem[] | Promise<ScriptItem[]>) {
      scripted.providers.push(async (query) => (await guard(file, async () => items(await fn(query), file))) ?? [])
    },
    /** With the id of a built-in source, changes that one. */
    source(id: string, { items: list, prefix, layout, ...own }: ScriptSource) {
      const load = async (text: string, tab: string) => (await guard(file, async () => items(await list!(text, tab), `${file}/${id}`))) ?? []
      const drawn = { ...(own.tabs && { tabs: safe(own.tabs, []) }), ...(own.note && { note: safe(own.note, '') }), ...(own.head && { head: safe(own.head, undefined) }) }
      sources = { ...sources, [id]: { ...sources[id], ...own, ...drawn, ...(list && { load, find: undefined }) } }
      if (prefix !== undefined) override(file, { prefixes: { [id]: prefix } })
      if (layout) override(file, { layout: Object.fromEntries(Object.entries(layout).map(([group, parts]) => [`${group}:${id}`, parts])) })
    },
    /** What a source shows has changed. Without a name, whichever is open. */
    refresh: (id?: string) => hooks.refresh(id),
    /** Last say over every list: drop, reorder or change what's in it. */
    results(fn: (items: Item[], query: string, source: string) => ScriptItem[]) {
      const own: Filter = (list, query, source) =>
        guardNow(file, () => fn(list, query, source).map((i) => (whole(i) ? i : asItem(i, i.id ?? `code:${file}/${i.title}`))), list)
      filters = [...filters, own]
    },
    /** Changes the score of a match, before the weak ones are dropped. */
    score(fn: (item: Item, query: string, score: number) => number) {
      scripted.scorers.push((item, query, score) => guardNow(file, () => Number(fn(item, query, score)) || 0, score))
    },
    /** A built-in name replaces that part. */
    part(name: string, draw: PartFn) {
      parts = {
        ...parts,
        [name](el, item) {
          return guardNow(file, () => draw(el, item), undefined)
        },
      }
    },
    style(name: string, style: Style) {
      registry.styles = { ...registry.styles, [name]: style }
    },
    css: (text: string) => addCss(file, text),
    /** An SVG path in the 0 -960 960 960 box of Material Symbols. */
    symbol(name: string, path: string) {
      registry.symbols = { ...registry.symbols, [name]: path }
    },
    onCopy(fn: (clip: Copied) => unknown) {
      copyFns.push((clip) => guard(file, () => fn(clip)))
    },
    on(hook: Hook, fn: (value: any) => void) {
      if (!(hook in hookFns)) throw new Error(`Unknown event "${hook}"`)
      hookFns[hook].push((value) => void guard(file, () => fn(value)))
    },
    hotkey: (keys: string, fn: () => unknown) => override(file, { hotkeys: { [keys]: fn } }),
    every(ms: number, fn: () => unknown) {
      timers.push(setInterval(() => void guard(file, fn), Math.max(100, ms)))
    },
    theme(id: string, t: Theme) {
      if (![t.bg, t.text, t.accent].every(isHex)) throw new Error(`Theme "${id}" needs bg, text and accent as #rrggbb`)
      registry.themes = { ...registry.themes, [id]: { ...t, scheme: t.scheme === 'light' ? 'light' : 'dark' } }
    },
    curve(name: string, raw: Curve | string | ((t: number) => number)) {
      const curve = toCurve(raw, registry.curves)
      if (!curve) throw new Error(`Curve "${name}" must be a curve, CSS text or a function that returns a number for every t from 0 to 1`)
      registry.curves = { ...registry.curves, [name]: curve }
      return curve
    },
    motion: (moment: string, value: object) => override(file, { motion: { moments: { [moment]: value } } } as Config),
    set: (value: Config) => override(file, value),
    get settings() {
      return JSON.parse(JSON.stringify(cfg.now)) as typeof cfg.now
    },
    clipboard: {
      read: () => call<string>('clipboard_read'),
      write: (text: string) => call('copy_text', { text: String(text), paste: false }),
      paste: (text: string) => paste(String(text)),
      image: (path: string, paste = false) => call('copy_image', { path, paste }),
      /** Starts the history. Without this nothing is kept. */
      record(options: object = {}) {
        recording = true
        void call('clips_record', { options }).catch((e) => report(e, file))
      },
      history: (query = '', { kind = '', limit = 200 } = {}) => call<Clip[]>('clips_search', { query, kind, limit }),
      full: (id: number) => call<string>('clip_text', { id }),
      use: (id: number, { plain = false, paste = true } = {}) => call('clip_use', { id, plain, paste }),
      update: (id: number, text: string) => call('clip_update', { id, text }),
      pin: (id: number, pinned = true) => call('clip_pin', { id, pinned }),
      remove: (id: number) => call('clip_delete', { id }),
      /** Returns how many. Pinned ones stay. */
      clear: () => call<number>('clips_clear'),
    },
    /** Every picture in these folders, with small copies and main colours made in the background. */
    pictures(folders: string[], changed: (library: Library) => void = () => {}) {
      const own: Library = { list: [], left: 0, refresh: watchPictures }
      const read = async () => {
        own.list = await call<Picture[]>('pictures_list', { folders })
        await guard(file, () => changed(own))
      }
      libraries.push({ folders, read, own })
      void read()
      if (!loading.size) void watchPictures()
      return own
    },
    async wallpaper(path: string, { here = false, fit = null as string | null } = {}) {
      await call('wallpaper_set', { path, here, fit })
      // Windows needs a moment to convert it.
      if (cfg.now.look.theme === 'wallpaper') setTimeout(() => void readWallpaper(), 1500)
    },
    files: {
      list: (path: string) => call('folder_list', { path }),
      read: (path: string) => call<string>('file_read', { path }),
      write: (path: string, text: string) => call('file_write', { path, text: String(text) }),
    },
    emoji: loadEmoji,
    /** How well `query` fits `text`, up to 100, and which letters. Null if it doesn't. */
    match,
    /** #hex, rgb(), hsl() and oklch() of a colour, or null. */
    colour(text: string) {
      const rgb = parseColor(text)
      return rgb && colorForms(rgb)
    },
    /** Address of the picture behind an icon, for <img>. */
    image: imageOf,
    store: {
      get: (key: string, or: unknown = null) => JSON.parse(localStorage.getItem(`code:${key}`) ?? 'null') ?? or,
      set: (key: string, value: unknown) => localStorage.setItem(`code:${key}`, JSON.stringify(value)),
    },
    open: (target: string, admin = false) => call('open', { target, admin }),
    exec: (program: string, args: string[] = [], cwd?: string) => call('exec', { program, args, cwd: cwd ?? null }),
    terminal: (command: string) => call('terminal', { command }),
    fetch: native ? nativeFetch : fetch,
    notify: (title: string, body = '') => call('notify', { title, body }),
    show: (source = 'search') => call('show', { view: source }),
    hide: () => hooks.close(),
    /** 'Ctrl+Shift+T', or several in a row: 'Ctrl+K Ctrl+C' */
    send: (keys: string) => call('keys_send', { keys }),
    type: (text: string) => call('keys_type', { text }),
    query: (text: string) => void (host.query = text),
    back: () => hooks.back(),
    get state() {
      const { source, item } = hooks.state()
      return { open: host.open, query: host.query, source, item }
    },
    get sources() {
      return Object.fromEntries(Object.values(hooks.state().sources).map(({ id, name, symbol }) => [id, { name, symbol, prefix: cfg.now.prefixes[id] ?? '' }]))
    },
    toast,
    ask,
    copy,
    /** Same names as the strings in `hotkeys`. */
    run: trigger,
    log: (...values: unknown[]) => void log(values.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))).join(' ')),
    call,
  }
}

function addCss(file: string, text: string) {
  const style = document.createElement('style')
  style.dataset.user = file
  style.textContent = text
  document.head.append(style)
}

/** import() doesn't say where a syntax error is, a script tag does. */
function syntaxLine(url: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const script = document.createElement('script')
    const done = (e?: ErrorEvent) => {
      removeEventListener('error', done)
      clearTimeout(late)
      script.remove()
      resolve(e?.lineno)
    }
    const late = setTimeout(done, 300)
    addEventListener('error', done)
    Object.assign(script, { type: 'module', src: url })
    document.head.append(script)
  })
}

async function runFile(name: string, source: string) {
  const scope = ((globalThis as any).__alula ??= {})
  scope[name] = api(name)
  // On the first line so error positions match the file.
  const url = URL.createObjectURL(new Blob([`const alula = globalThis.__alula[${JSON.stringify(name)}];${source}\n//# sourceURL=${name}`], { type: 'text/javascript' }))
  loading.add(name)
  try {
    const { default: config } = await import(/* @vite-ignore */ url)
    if (config && typeof config === 'object') override(name, config)
    if (name === 'config.js') {
      working = layers.config
      localStorage.setItem('config', JSON.stringify(working))
    }
  } catch (e) {
    const line = e instanceof SyntaxError && !e.stack?.includes(`${name}:`) ? await syntaxLine(url) : undefined
    report(e, line ? `${name}:${line}` : name)
    // A typo must not drop the shortcuts or the ignored programs.
    if (name === 'config.js') layers.config = working
  } finally {
    URL.revokeObjectURL(url)
    loading.delete(name)
    override(name, {})
  }
}

export async function loadScripts() {
  const files = await call<{ name: string; source: string }[]>('code_list')
  fire('reload')
  timers.forEach(clearInterval)
  timers = []
  Object.values(hookFns).forEach((list) => (list.length = 0))
  copyFns.length = 0
  libraries = []
  recording = false
  Object.assign(scripted, { items: [], providers: [], scorers: [] })
  Object.assign(registry, { curves: {}, themes: {}, styles: {}, symbols: {} })
  sources = {}
  parts = {}
  filters = []
  layers = { plugins: {}, config: {}, live: {} }
  told.clear()

  const before = document.querySelectorAll('style[data-user]')
  held = running.ready
  for (const f of files) if (f.name.endsWith('.css')) addCss(f.name, f.source)
  // config.js goes first so a plugin waiting on the network can't hold up the shortcuts.
  await runFile('config.js', files.find((f) => f.name === 'config.js')?.source ?? '')
  running.ready = true
  const plugins = Promise.all(files.filter((f) => f.name.startsWith('plugins/') && f.name.endsWith('.js')).map((f) => runFile(f.name, f.source)))
  await Promise.race([plugins, new Promise((r) => setTimeout(r, 400))])
  before.forEach((s) => s.remove())
  held = false
  publish()
  await plugins
  if (!recording) void call('clips_record', { options: null })
  void watchPictures()
  for (const [file, value] of unchecked.splice(0)) check(file, value)
}

export async function startScripts() {
  let queue = Promise.resolve()
  const reload = () => (queue = queue.then(loadScripts, loadScripts))
  await listen('code', reload)
  await listen<number>('pictures', (left) => {
    for (const { own, read } of libraries) {
      own.left = left
      void read()
    }
  })
  await listen<{ id: number; fresh: boolean }>('clip', async ({ id, fresh }) => {
    fire('clip')
    if (!fresh || !copyFns.length) return
    const clip = (await call<Clip[]>('clips_search', { query: '', kind: '', limit: 200 })).find((c) => c.id === id)
    if (!clip) return
    for (const fn of copyFns) {
      const out = await fn({ ...clip, full: () => call<string>('clip_text', { id }) })
      if (out === false) return void call('clip_delete', { id })
      if (typeof out === 'string') await call('clip_update', { id, text: out })
    }
  })
  await reload()
}
