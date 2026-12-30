import { call } from './api.ts'
import { copy, host, paste, toast } from './host.svelte.ts'
import { habit, match, picked, recent } from './rank.ts'
import { cfg } from './settings.svelte.ts'
import { bytes, colorForms, fill, parseColor, parseTimer, password, timeIn } from './text.ts'
import type { Action, Item, Link } from './types.ts'
import { randomWallpaper } from '../sources/wallpapers.svelte.ts'

type AppInfo = { id: string; name: string; path: string | null }
type OpenWindow = { hwnd: number; title: string; path: string; minimized: boolean }
type Found = { path: string; name: string; dir: boolean; score: number }
type Process = { pid: number; name: string; path: string; memory: number }

const open = (target: string, admin = false) => call('open', { target, admin })
const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path
const stem = (path: string) => fileName(path).replace(/\.\w+$/, '')

let apps: Item[] = $state.raw([])
let windows: Item[] = $state.raw([])
let timers: { label: string; at: number }[] = $state([])

type Scripted = {
  items: Item[]
  providers: ((query: string) => Promise<Item[]>)[]
  scorers: ((item: Item, query: string, score: number) => number)[]
}
export const scripted: Scripted = $state.raw({ items: [], providers: [], scorers: [] })

function appItem(a: AppInfo): Item {
  const actions: Action[] = [{ label: 'Open', run: () => open(`shell:AppsFolder\\${a.id}`) }]
  if (a.path)
    actions.push(
      { label: 'Run as administrator', key: 'Ctrl+Enter', run: () => open(a.path!, true) },
      { label: 'Show in folder', key: 'Ctrl+O', run: () => call('reveal', { path: a.path }) },
      { label: 'Copy path', key: 'Ctrl+Shift+C', run: () => copy(a.path!), stay: true },
    )
  return { id: `app:${a.id}`, title: a.name, icon: `app:${a.id}`, kind: 'App', keywords: a.path ? stem(a.path) : '', actions }
}

const command = (id: string, title: string, icon: string, run: Action['run'], more: Partial<Item> & { confirm?: string; stay?: boolean } = {}): Item => {
  const { confirm, stay, ...item } = more
  return { id: `cmd:${id}`, title, icon, kind: 'Command', actions: [{ label: 'Run', run, confirm, stay }], ...item }
}

const sys = (action: string) => () => call('system', { action })
const edit = (name: string) => () => call('edit', { name })

async function pickColour() {
  host.hold = true
  try {
    const { sRGBHex } = await new (window as any).EyeDropper().open()
    await call('copy_text', { text: sRGBHex, paste: false })
    host.query = sRGBHex
    toast(`Copied ${sRGBHex}`)
  } catch (e) {
    if ((e as Error).name !== 'AbortError') throw e
  } finally {
    host.hold = false
  }
}

const ZONES: [string, string, string][] = [
  ['left', 'Left half', '0,0,.5,1'],
  ['right', 'Right half', '.5,0,.5,1'],
  ['top', 'Top half', '0,0,1,.5'],
  ['bottom', 'Bottom half', '0,.5,1,.5'],
  ['top-left', 'Top left quarter', '0,0,.5,.5'],
  ['top-right', 'Top right quarter', '.5,0,.5,.5'],
  ['bottom-left', 'Bottom left quarter', '0,.5,.5,.5'],
  ['bottom-right', 'Bottom right quarter', '.5,.5,.5,.5'],
  ['first-third', 'First third', '0,0,.33,1'],
  ['middle-third', 'Middle third', '.33,0,.34,1'],
  ['last-third', 'Last third', '.67,0,.33,1'],
  ['center', 'Centre', '.15,.1,.7,.8'],
  ['maximize', 'Maximise', '0,0,1,1'],
  ['minimize', 'Minimise', '.2,.86,.6,.14'],
]

const PAGES: [string, string, string][] = [
  ['display', 'Display', 'symbol:desktop_windows'],
  ['sound', 'Sound', 'symbol:volume_up'],
  ['bluetooth', 'Bluetooth', 'symbol:bluetooth'],
  ['network', 'Network and internet', 'symbol:wifi'],
  ['personalization', 'Personalisation', 'symbol:palette'],
  ['appsfeatures', 'Installed apps', 'symbol:apps'],
  ['defaultapps', 'Default apps', 'symbol:app_registration'],
  ['startupapps', 'Startup apps', 'symbol:rocket_launch'],
  ['powersleep', 'Power and battery', 'symbol:battery_charging_full'],
  ['storagesense', 'Storage', 'symbol:hard_drive'],
  ['notifications', 'Notifications', 'symbol:notifications'],
  ['keyboard', 'Keyboard', 'symbol:keyboard'],
  ['mousetouchpad', 'Mouse', 'symbol:mouse'],
  ['windowsupdate', 'Windows Update', 'symbol:update'],
  ['about', 'About this PC', 'symbol:info'],
]

const COMMANDS: Item[] = [
  command('edit', 'Edit config.js', 'symbol:code', edit('config.js'), { keywords: 'settings preferences options customise shortcut' }),
  command('css', 'Edit style.css', 'symbol:palette', edit('style.css'), { keywords: 'settings theme customise' }),
  command('log', 'Show the Alula log', 'symbol:notes', edit('alula.log'), { keywords: 'errors debug' }),
  command('inspect', 'Inspect the launcher', 'symbol:code', () => {
    host.hold = true
    return call('inspect')
  }, { keywords: 'devtools html css console debug', stay: true }),
  command('colour', 'Pick a colour from the screen', 'symbol:colorize', pickColour, { keywords: 'color eyedropper picker', stay: true }),
  command('password', 'Generate a password', 'symbol:password', () => paste(password(20)), {
    keywords: 'random secret',
    actions: [
      { label: 'Paste', run: () => paste(password(20)) },
      { label: 'Copy', key: 'Ctrl+C', run: () => copy(password(20)), stay: true },
    ],
  }),
  command('uuid', 'Generate a UUID', 'symbol:fingerprint', () => paste(crypto.randomUUID()), { keywords: 'guid random id' }),
  command('screenshot', 'Take a screenshot', 'symbol:screenshot_region', () => open('ms-screenclip:'), { keywords: 'snip capture screen' }),
  command('lock', 'Lock', 'symbol:lock', sys('lock'), { keywords: 'computer pc screen' }),
  command('sleep', 'Sleep', 'symbol:bedtime', sys('sleep'), { keywords: 'suspend computer' }),
  command('screen-off', 'Turn off the display', 'symbol:tv_off', sys('screen-off'), { keywords: 'monitor screen' }),
  command('restart', 'Restart', 'symbol:restart_alt', sys('restart'), { keywords: 'reboot computer', confirm: 'Press again to restart' }),
  command('shutdown', 'Shut down', 'symbol:power_settings_new', sys('shutdown'), { keywords: 'power off turn off computer', confirm: 'Press again to shut down' }),
  command('signout', 'Sign out', 'symbol:logout', sys('signout'), { keywords: 'log off log out', confirm: 'Press again to sign out' }),
  command('empty-bin', 'Empty the recycle bin', 'symbol:delete_sweep', sys('empty-bin'), { keywords: 'trash delete', confirm: 'Press again to empty it' }),
  command('dark-mode', 'Switch Windows between light and dark', 'symbol:contrast', sys('dark-mode'), { keywords: 'theme mode', stay: true }),
  command('volume-up', 'Volume up', 'symbol:volume_up', sys('volume-up'), { keywords: 'sound louder', stay: true }),
  command('volume-down', 'Volume down', 'symbol:volume_down', sys('volume-down'), { keywords: 'sound quieter', stay: true }),
  command('mute', 'Mute', 'symbol:volume_off', sys('mute'), { keywords: 'sound volume unmute', stay: true }),
  command('play', 'Play or pause', 'symbol:play_pause', sys('play'), { keywords: 'music media', stay: true }),
  command('next', 'Next track', 'symbol:skip_next', sys('next'), { keywords: 'music media skip', stay: true }),
  command('previous', 'Previous track', 'symbol:skip_previous', sys('previous'), { keywords: 'music media back', stay: true }),
  command('rescan', 'Rescan apps and files', 'symbol:refresh', async () => {
    await call('icons_reset')
    await Promise.all([call('files_rescan'), loadApps()])
    toast('Rescanning')
  }, { keywords: 'refresh index icons', stay: true }),
  command('config', 'Open the Alula folder', 'symbol:folder', async () => open(await call<string>('config_dir')), { keywords: 'config settings plugins emojis' }),
  command('quit', 'Quit Alula', 'symbol:close', () => call('quit'), { keywords: 'exit close' }),
  ...ZONES.map(([id, title, zone]) =>
    command(`snap-${id}`, title, `zone:${zone}`, () => call('window_snap', { to: id }), { kind: 'Window', keywords: 'move window snap resize tile' }),
  ),
  ...PAGES.map(([id, title, icon]) =>
    command(`page-${id}`, title, icon, () => open(`ms-settings:${id}`), { kind: 'Windows settings', keywords: 'settings control panel' }),
  ),
]

/** Only there while the module is on. */
const MODULE_COMMANDS: Record<string, Item[]> = {
  clipboard: [
    command('clear-clips', 'Clear clipboard history', 'symbol:mop', async () => toast(`Removed ${await call<number>('clips_clear')} clips. Pins stayed`), {
      keywords: 'delete wipe',
      confirm: 'Press again to clear',
      stay: true,
    }),
  ],
  wallpapers: [
    command('random-wallpaper', 'Random wallpaper', 'symbol:casino', randomWallpaper, { keywords: 'shuffle change desktop background picture' }),
    command('wallpaper-folder', 'Open the wallpaper folder', 'symbol:folder', async () => open(await call<string>('walls_folder', { create: true })), { keywords: 'pictures background' }),
  ],
}

const snippetText = (text: string) => fill(text, () => call<string>('clipboard_read'))

const snippets = (): Item[] =>
  cfg.now.snippets.map((s) => ({
    id: `snip:${s.key}`,
    title: s.name || s.key,
    subtitle: s.text.replace(/\s+/g, ' ').slice(0, 90),
    icon: 'symbol:short_text',
    kind: 'Snippet',
    keywords: s.key,
    actions: [
      { label: 'Paste', run: async () => paste(await snippetText(s.text)) },
      { label: 'Copy', key: 'Ctrl+C', run: async () => copy(await snippetText(s.text)), stay: true },
    ],
  }))

const search = (l: Link, text: string): Item => ({
  id: `link:${l.key}`,
  title: `Search ${l.name} for “${text}”`,
  icon: 'symbol:travel_explore',
  subtitle: l.key,
  kind: 'Web search',
  fleeting: true,
  actions: [
    { label: 'Search', run: () => open(l.url.replaceAll('%s', encodeURIComponent(text))) },
    { label: 'Copy link', key: 'Ctrl+C', run: () => copy(l.url.replaceAll('%s', encodeURIComponent(text))), stay: true },
  ],
})

const links = (): Item[] =>
  cfg.now.links.map((l) => ({
    id: `link:${l.key}`,
    title: l.name,
    subtitle: l.url.includes('%s') ? `Type ${l.key}, a space, then your search` : l.url,
    icon: 'symbol:language',
    kind: 'Web',
    keywords: l.key,
    actions: [{ label: 'Open', run: () => open(l.url.includes('%s') ? new URL(l.url).origin : l.url) }],
  }))

const windowItem = (w: OpenWindow): Item => ({
  id: `win:${w.hwnd}`,
  title: w.title,
  subtitle: stem(w.path),
  icon: `file:${w.path}`,
  kind: w.minimized ? 'Minimised' : 'Open window',
  fleeting: true,
  actions: [
    { label: 'Switch to', run: () => call('window_focus', { hwnd: w.hwnd }) },
    { label: 'Close window', key: 'Ctrl+W', run: () => call('window_close', { hwnd: w.hwnd }).then(() => void setTimeout(loadWindows, 300)), stay: true },
  ],
})

export const fileItem = (f: { path: string; name?: string; dir?: boolean }): Item => ({
  id: `file:${f.path}`,
  title: f.name ?? fileName(f.path),
  subtitle: f.path.slice(0, -(f.name ?? fileName(f.path)).length - 1),
  icon: `file:${f.path}`,
  kind: f.dir ? 'Folder' : 'File',
  actions: [
    { label: 'Open', run: () => open(f.path) },
    { label: 'Show in folder', key: 'Ctrl+O', run: () => call('reveal', { path: f.path }) },
    { label: 'Copy path', key: 'Ctrl+Shift+C', run: () => copy(f.path), stay: true },
  ],
})

export async function loadApps() {
  apps = (await call<AppInfo[]>('apps_list')).map(appItem)
}

export async function loadWindows() {
  windows = (await call<OpenWindow[]>('windows_list')).map(windowItem)
}

const pools: Record<string, () => Item[]> = {
  apps: () => apps,
  actions: () => [...scripted.items, ...COMMANDS, ...cfg.now.modules.flatMap((m) => MODULE_COMMANDS[m] ?? [])],
  snippets,
  links,
  windows: () => windows,
}

const catalog = () => Object.values(pools).flatMap((pool) => pool())

const names = (i: Item) => [i.id, i.id.replace(/^(cmd|code):/, ''), i.title].map((n) => n.toLowerCase())
const listedIn = (list: string[]) => {
  const all = new Set(list.map((n) => n.toLowerCase()))
  return (i: Item) => names(i).some((n) => all.has(n))
}

/** By id, with or without cmd: in front, or by title. */
export function named(name: string, all = catalog()): Item | undefined {
  if (name.startsWith('file:')) return fileItem({ path: name.slice(5) })
  const wanted = name.toLowerCase()
  return all.find((i) => names(i).slice(0, 2).includes(wanted)) ?? all.find((i) => i.title.toLowerCase() === wanted)
}

const grouped = (group: string, items: Item[], rank = 0): Item[] => items.map((i) => ({ ...i, group, rank }))

function home(): Item[] {
  const { pins, hidden, limits, home: groups } = cfg.now
  const all = catalog()
  const [isHidden, isPinned] = [listedIn(hidden), listedIn(pins)]
  const pick = (ids: string[]) => ids.map((id) => named(id, all)).filter((i): i is Item => !!i && !isHidden(i))
  const now = Date.now()
  const lists: Record<string, () => Item[]> = {
    timers: () =>
      timers.filter((t) => t.at > now).map((t) => ({
        id: `timer:${t.at}`,
        title: t.label,
        subtitle: `Ends at ${new Date(t.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        icon: 'symbol:timer',
        fleeting: true,
        actions: [{ label: 'Close', run: () => {} }],
      })),
    pins: () => pick(pins),
    recent: () => pick(recent()).filter((i) => !isPinned(i)).slice(0, limits.recent),
    windows: () => windows.slice(0, limits.windows).map((w) => ({ ...w, kind: w.kind === 'Minimised' ? w.kind : undefined })),
  }
  const titles: Record<string, string> = { timers: 'Timers', pins: 'Pinned', recent: 'Recent', windows: 'Open windows' }
  return groups.flatMap((g) => grouped(titles[g] ?? '', lists[g]?.() ?? []))
}

const SITE = /^(https?:\/\/\S+|(?:[\w-]+\.)+(?:com|org|net|io|dev|app|gg|me|co|ai|tv|edu|gov|info|xyz|wtf|uk|de|fr|ua|pl|eu|ca|us|jp)(?:[/?#:]\S*)?)$/i

function direct(q: string): Item[] {
  const top: Item[] = []
  const [, key, rest] = /^(\S+)\s+(.+)$/.exec(q) ?? []
  const bang = key && cfg.now.links.find((l) => l.key === key.toLowerCase() && l.url.includes('%s'))
  if (bang) top.push(search(bang, rest))

  const rgb = parseColor(q)
  if (rgb) {
    const forms = colorForms(rgb)
    top.push({
      id: 'colour', title: forms[0].value, big: forms[0].value, subtitle: forms.slice(1).map((f) => f.value).join('   '), icon: forms[0].value, kind: 'Colour', fleeting: true,
      actions: forms.map((f) => ({ label: `Copy ${f.label}`, run: () => copy(f.value) })),
    })
  }

  const timer = /^timer\s+(.+)$/i.exec(q) && parseTimer(q.replace(/^timer\s+/i, ''))
  if (timer) {
    const at = Date.now() + timer.seconds * 1000
    top.push({
      id: 'timer', title: `Start timer: ${timer.label}`, icon: 'symbol:timer', kind: 'Timer', fleeting: true,
      subtitle: `Rings at ${new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`,
      actions: [{ label: 'Start', run: async () => { await call('timer', timer); timers.push({ label: timer.label, at }) } }],
    })
  }

  const place = /^time\s+(?:in\s+)?(.+)$/i.exec(q)?.[1]
  const there = place && timeIn(place)
  if (there) top.push({ id: 'time', title: there.time, big: there.time, subtitle: `${there.zone}, ${there.day}`, icon: 'symbol:schedule', kind: 'Time', fleeting: true, actions: [{ label: 'Copy', run: () => copy(there.time) }] })

  if (SITE.test(q)) {
    const url = /^https?:/i.test(q) ? q : `https://${q}`
    top.push({ id: 'site', title: `Open ${q}`, icon: 'symbol:language', kind: 'Web', fleeting: true, actions: [{ label: 'Open', run: () => open(url) }] })
  }
  return top.map((i) => ({ ...i, rank: 3 }))
}

function ranked(q: string, items: Item[], most = cfg.now.limits.results): Item[] {
  const isHidden = listedIn(cfg.now.hidden)
  const aliases = new Map(Object.entries(cfg.now.aliases).map(([name, alias]) => [name.toLowerCase(), alias]))
  const learned = picked(q)
  const scored: Item[] = []
  for (const item of items) {
    if (isHidden(item)) continue
    const title = match(q, item.title)
    const alias = aliases.size ? names(item).map((n) => aliases.get(n)).find(Boolean) : undefined
    const words = (item.keywords ?? '').split(' ').filter(Boolean)
    const side = Math.max(0, ...words.map((w) => (match(q, w)?.score ?? 0) * 0.75), (match(q, `${item.kind ?? ''}`)?.score ?? 0) * 0.35)
    const whole = !title && q.includes(' ') ? (match(q, `${item.title} ${item.keywords ?? ''}`)?.score ?? 0) * 0.7 : 0
    let score = Math.max(title?.score ?? 0, side, whole)
    if (alias && alias.toLowerCase().startsWith(q.toLowerCase())) score = alias.length === q.length ? 140 : 95
    if (score) {
      if (item.kind === 'App') score += 3
      if (item.id.startsWith('win:')) score -= 6
      score += habit(item.id) + (learned === item.id ? 25 : 0)
    }
    for (const fn of scripted.scorers) score = fn(item, q, score)
    if (score <= 0) continue
    scored.push({ ...item, score, hits: title?.hits })
  }
  scored.sort((a, b) => b.score! - a.score!)
  const best = scored[0]?.score ?? 0
  return scored.filter((i) => i.score! > best * 0.35).slice(0, most)
}

export const pool = (id: string) => (text: string) => {
  const items = pools[id]()
  const isHidden = listedIn(cfg.now.hidden)
  return text ? ranked(text, items, 100) : items.filter((i) => !isHidden(i)).sort((a, b) => (id === 'windows' ? 0 : a.title.localeCompare(b.title)))
}

export const web = (text: string): Item[] => (text ? cfg.now.links.filter((l) => l.url.includes('%s')).map((l) => search(l, text)) : [])

export const shell = (line: string): Item[] =>
  line ? [{ id: 'shell', title: line, subtitle: `Run in ${cfg.now.general.shell}`, icon: 'symbol:terminal', kind: 'Command', fleeting: true, actions: [{ label: 'Run', run: () => call('terminal', { command: line }) }] }] : []

export function everything(q: string): Item[] {
  if (!q) return home()
  const on = cfg.now.search
  const found = ranked(q, on.flatMap((id) => pools[id]?.() ?? []))
  return [...direct(q), ...found, ...(on.includes('web') ? grouped('Search the web', web(q).slice(0, 1), -2) : [])]
}

export async function everythingLate(q: string): Promise<Item[]> {
  if (!q) return []
  const on = cfg.now.search
  const lists = [on.includes('calc') ? answer(q) : [], processes(q), provided(q), on.includes('files') ? files(q, cfg.now.limits.files, 3) : []]
  return (await Promise.all(lists.map((l) => Promise.resolve(l).catch(() => [] as Item[])))).flat()
}

const MONEY = /[$€£¥₴₽₹]|\b[a-z]{3}\b.*\b(?:to|in|as)\b|\b(?:to|in|as)\s+[a-z]{3}\b/i
let rates: Promise<void> | undefined

/** Cached for 12 hours. */
function loadRates() {
  rates ??= (async () => {
    const kept = JSON.parse(localStorage.getItem('rates') ?? 'null')
    let table = kept?.table
    if (!table || Date.now() - kept.at > 43_200_000) {
      const reply = await fetch('https://open.er-api.com/v6/latest/USD')
      table = (await reply.json()).rates
      localStorage.setItem('rates', JSON.stringify({ at: Date.now(), table }))
    }
    await call('set_rates', { rates: table })
  })().catch(() => {
    rates = undefined
  })
  return rates
}

export async function answer(q: string): Promise<Item[]> {
  if (!/\d/.test(q) || q.length < 2 || parseColor(q)) return []
  if (MONEY.test(q)) await loadRates()
  const result = await call<{ text: string; trivial: boolean } | null>('calc', { query: q })
  if (!result || result.trivial) return []
  const plain = result.text.replace(/^approx\. /, '')
  return [{
    id: 'answer', title: result.text, big: result.text, subtitle: q, icon: 'symbol:calculate', kind: 'Result', fleeting: true, rank: 2,
    actions: [
      { label: 'Copy', run: () => copy(plain) },
      { label: 'Paste', key: 'Ctrl+Enter', run: () => paste(plain) },
      { label: 'Keep calculating', key: 'Ctrl+E', symbol: 'edit', run: () => void (host.query = plain), stay: true },
    ],
  }]
}

export async function files(q: string, limit = 50, letters = 1): Promise<Item[]> {
  if (!cfg.now.files.on || q.length < letters) return []
  const found = await call<Found[]>('files_search', { query: q, limit })
  return grouped('Files', found.map((f) => ({ ...fileItem(f), hits: match(q, f.name)?.hits })), -1)
}

async function processes(query: string): Promise<Item[]> {
  const name = /^(?:kill|end)\s*(.*)$/i.exec(query)?.[1]
  if (name === undefined) return []
  const list = await call<Process[]>('processes_list')
  return grouped('Running processes', list.filter((p) => !name || match(name, p.name)).slice(0, 30).map((p) => ({
    id: `pid:${p.pid}`, title: p.name, subtitle: `${bytes(p.memory)}, process ${p.pid}`, icon: p.path ? `file:${p.path}` : 'symbol:memory', fleeting: true,
    actions: [{ label: 'End process', symbol: 'close', confirm: 'Press again to end it', stay: true, run: async () => { await call('process_end', { pid: p.pid }); toast(`Ended ${p.name}`) } }],
  })), 1)
}

async function provided(query: string): Promise<Item[]> {
  const all = await Promise.all(scripted.providers.map((p) => p(query)))
  return all.flat().map((i) => ({ ...i, rank: i.rank ?? (i.big ? 2 : -0.5) }))
}
