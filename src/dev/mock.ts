// Stands in for the native side in a browser, for `npm run dev` and the page in the docs.
import apps from './apps.json'
import desk from './desk.jpg'
import photos from './walls.json'

const listeners = new Map<string, Set<(p: unknown) => void>>()
const emit = (event: string, payload?: unknown) => listeners.get(event)?.forEach((fn) => fn(payload))

export const listen = (event: string, fn: (p: unknown) => void) => {
  if (!listeners.has(event)) listeners.set(event, new Set())
  listeners.get(event)!.add(fn)
  return () => void listeners.get(event)!.delete(fn)
}

const names = Object.keys(apps)
const now = Date.now()
const clip = (id: number, kind: string, text: string, app: string, more = {}) => ({ id, kind, text, length: text.length, rich: false, width: 0, height: 0, app, app_path: '', pinned: false, at: now - id * 700_000, ocr: '', ...more })

let clips = [
  clip(1, 'text', 'Meet at the north gate at 18:30, bring the tickets 🎟️', 'Signal', { pinned: true }),
  clip(2, 'color', '#7cc0f5', 'Inkscape'),
  clip(3, 'link', 'https://github.com/jdecked/twemoji/blob/main/README.md', 'Firefox'),
  clip(4, 'text', "const at = sampler(curve)\nfor (let i = 0; i <= 60; i++) {\n  frames.push(at(i / 60));\n}", 'Zed', { rich: true }),
  clip(5, 'files', 'C:\\Users\\sam\\Pictures\\harbour.jpg\nC:\\Users\\sam\\Pictures\\pier.jpg\nC:\\Users\\sam\\Documents\\invoice-1182.pdf\nC:\\a.txt', 'explorer'),
  clip(6, 'text', 'Ask Mira if the van is free on Saturday. The big shelf does not fit in the car.', 'Obsidian'),
  clip(7, 'color', 'rgb(236, 96, 72)', 'Krita'),
  clip(8, 'text', 'INV-1182', 'Firefox'),
  clip(9, 'link', 'https://en.wikipedia.org/wiki/Alula', 'Firefox'),
  clip(10, 'text', 'npm run dist', 'Terminal'),
  clip(11, 'text', '48.8584, 2.2945', 'Firefox'),
]

type File = { name: string; source: string }
/** Files of the config folder. Set `code` in sessionStorage to try others. */
let code: File[] = JSON.parse(globalThis.sessionStorage?.getItem('code') ?? '[{ "name": "config.js", "source": "export default {}" }]')

const disk: Record<string, string> = {
  '~/Notes/ferry times.md': 'Out 07:40, 12:15, 18:30\nBack 09:05, 13:50, 20:10\nNo late boat on Sundays.',
  '~/Notes/paint.md': 'Hall: RAL 9010\nDoors: RAL 7016, two coats\nStill need masking tape.',
  '~/Notes/shopping.md': 'oats\nlemons\nlamp oil\ncat food, the blue one',
  '~/Notes/van.md': 'Oil change at 142,000 km.\nSpare key is with Mira.',
}

const commits = ['9f31c02 Keep the map open when the panel folds', '41be7d8 Tide table for March', 'c07aa15 Fix the width of the date column', '2d9e640 Smaller photos on the front page', 'e81f3b7 First timetable']

const albums = Object.entries(photos) as [string, [width: number, height: number, colours: [number, number][]]][]
const pictures = albums.map(([name, [width, height, colours]], i) => ({
  id: `${i.toString(16).padStart(8, '0')}-${name.replace('/', '-')}.jpg`,
  path: `C:\\Users\\sam\\Documents\\Wallpapers\\${name.replace('/', '\\')}.jpg`,
  width,
  height,
  size: 2e6 + i,
  at: now - i * 9e6,
  colours,
}))

const commands: Record<string, (a: any) => unknown> = {
  wallpaper: () => ({ stamp: 1, pixels: Array.from({ length: 400 }, (_, i) => (i % 3 ? 0x8d99a1 : 0x5d6247)) }),
  code_list: () => code,
  config_dir: () => 'C:\\Users\\sam\\AppData\\Roaming\\Alula',
  apps_list: () => names.map((name) => ({ id: `${name}.svg`, name, path: `C:\\Program Files\\${name}\\${name}.exe` })),
  windows_list: () => [['shelf.svg', 'Inkscape'], ['mock.ts, alula', 'Zed'], ['Mira', 'Signal'], ['Alula, Wikipedia', 'Firefox'], ['trip.mp4', 'VLC'], ['pier.blend', 'Blender']].map(([title, app], i) => ({ hwnd: i + 1, title, path: `${app}.svg`, minimized: i === 6 })),
  clips_search: ({ query, kind }) =>
    clips.filter((c) => (!kind || c.kind === kind || (kind === 'pinned' && c.pinned)) && c.text.toLowerCase().includes(query.toLowerCase())),
  clip_text: ({ id }) => clips.find((c) => c.id === id)?.text,
  clip_pin: ({ id, pinned }) => void clips.forEach((c) => c.id === id && (c.pinned = pinned)),
  clip_delete: ({ id }) => void (clips = clips.filter((c) => c.id !== id)),
  clip_update: ({ id, text }) => void clips.forEach((c) => c.id === id && (c.text = text)),
  files_search: ({ query }) => ['notes.md', 'budget 2026.xlsx', 'harbour.jpg'].filter((n) => n.includes(query)).map((name) => ({ path: `C:\\Users\\sam\\Documents\\${name}`, name, dir: false, score: 1 })),
  processes_list: () => names.map((name, i) => ({ pid: 100 + i, name: `${name}.exe`, path: '', memory: (names.length - i) * 9e7 })),
  calc: ({ query }) => (/^[\d+\-*/. ()]+$/.test(query) ? { text: String(Function(`return ${query}`)()), trivial: !/[+\-*/]/.test(query) } : null),
  keys_set: () => [],
  pictures_list: () => pictures,
  wallpaper_set: ({ path }) => console.info('wallpaper', path),
  folder_list: ({ path }) =>
    Object.keys(disk).filter((file) => file.startsWith(`${path}/`)).map((file) => ({ name: file.slice(path.length + 1), path: file, dir: false, size: disk[file].length, at: now })),
  file_read: ({ path }) => disk[path],
  file_write: ({ path, text }) => void (disk[path] = text),
  exec: ({ program }) => ({ code: 0, stdout: program === 'git' ? commits.join('\n') : '', stderr: '' }),
  clipboard_read: () => 'copied text',
  log: ({ text }) => console.info(text),
}

export const call = (command: string, args: any) => commands[command]?.(args)

export function demo(view = 'search') {
  document.body.style.background = `center/cover url("${desk}")`
  emit('open', { view, glass: false, x: 0, y: 0, width: innerWidth, height: innerHeight })
}
;(globalThis as any).demo = demo

// Framed by the docs, which send the files from their editor and what to type.
if (globalThis.parent && parent !== window) {
  addEventListener('message', async (e) => {
    if (e.origin !== location.origin || !Array.isArray(e.data?.code)) return
    code = e.data.code
    emit('code')
    if (typeof e.data.type !== 'string') return
    await new Promise((r) => setTimeout(r, 300))
    demo()
    await new Promise((r) => setTimeout(r, 200))
    const field = document.querySelector<HTMLInputElement>('.input')!
    field.value = e.data.type
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
  document.addEventListener('pointerdown', () => document.querySelector('.window.open') || demo())
  // Opening it must not take the focus from the page around it.
  const focus = HTMLElement.prototype.focus
  HTMLElement.prototype.focus = function (options) {
    if (document.hasFocus()) focus.call(this, options)
  }
  parent.postMessage('ready', location.origin)
}
