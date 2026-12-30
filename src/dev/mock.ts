// Fake backend for `npm run dev`. Takes ?style=material&theme=jay.
const listeners = new Map<string, Set<(p: unknown) => void>>()
const emit = (event: string, payload?: unknown) => listeners.get(event)?.forEach((fn) => fn(payload))

export const listen = (event: string, fn: (p: unknown) => void) => {
  if (!listeners.has(event)) listeners.set(event, new Set())
  listeners.get(event)!.add(fn)
  return () => void listeners.get(event)!.delete(fn)
}

const art = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`
const names = ['Visual Studio Code', 'Spotify', 'Discord', 'Microsoft Edge', 'Figma', 'Blender', 'Calculator', 'Notepad', 'Paint', 'Steam', 'File Explorer', 'Terminal', 'Obsidian', 'Task Manager', 'Photos']
const now = Date.now()
const clip = (id: number, kind: string, text: string, app: string, more = {}) => ({ id, kind, text, length: text.length, rich: false, width: 0, height: 0, app, app_path: '', pinned: false, at: now - id * 700_000, ocr: '', ...more })

let clips = [
  clip(1, 'text', 'Meet at the north gate at 18:30, bring the tickets 🎟️', 'Discord', { pinned: true }),
  clip(2, 'color', '#7cc0f5', 'Figma'),
  clip(3, 'link', 'https://github.com/jdecked/twemoji/blob/main/README.md', 'Edge'),
  clip(4, 'text', "const at = sampler(curve)\nfor (let i = 0; i <= 60; i++) {\n  frames.push(at(i / 60));\n}", 'Code', { rich: true }),
  clip(5, 'files', 'C:\\Users\\sam\\Pictures\\harbour.jpg\nC:\\Users\\sam\\Pictures\\pier.jpg\nC:\\Users\\sam\\Documents\\invoice-1182.pdf\nC:\\a.txt', 'explorer'),
  clip(6, 'text', 'The jay buries thousands of acorns each autumn and forgets enough of them to plant whole woods.', 'Obsidian'),
  clip(7, 'color', 'rgb(236, 96, 72)', 'Figma'),
  clip(8, 'text', 'INV-1182', 'Edge'),
  clip(9, 'link', 'https://en.wikipedia.org/wiki/Alula', 'Edge'),
  clip(10, 'text', 'npm run dist', 'Terminal'),
  clip(11, 'text', '48.8584, 2.2945', 'Edge'),
]

const style = new URLSearchParams(location.search).get('style')
const theme = new URLSearchParams(location.search).get('theme')
const code = [
  { name: 'config.js', source: sessionStorage.getItem('config') ?? `export default ${JSON.stringify({ modules: ['clipboard', 'emoji', 'wallpapers'], ...(style && { style }), ...(theme && { look: { theme } }) })}\n` },
  { name: 'style.css', source: '' },
]

/** Hills under a sky, one per set of colours. See vite.config.ts for the pictures. */
const skies = ['28435c-d88f7a-3a2a36', '0b1026-31447a-0a0d18', 'f6c9c0-f2e4d5-b5677a', '9ad0ec-e9f5f9-3f7d4e', '1c0f2e-c2417c-120a1c', 'f2b84b-e4572e-5b2333', '0f3d3e-4fb0a5-0a2324', 'e8e8e8-ffffff-9a9a9a', '101010-3c3c3c-050505', '3a6ea5-a9cbe8-1d3557', '5b8c3a-dfe8a6-2c4a1e', '6a4c93-c8b6ff-2b1b45', 'd62828-f77f00-3d0c11', 'f4e285-f4a259-5b8e7d', '264653-e9c46a-1a2f38', 'ffafcc-bde0fe-a2628a', '7f5539-ddb892-3b2618', '006d77-83c5be-003840']
const walls = Array.from({ length: Number(new URLSearchParams(location.search).get('walls') ?? 72) }, (_, i) => {
  const [top, low, ground] = skies[i % skies.length].split('-')
  const [width, height] = [[3840, 2160], [1920, 1080], [5120, 1440], [2560, 1440], [1440, 3040]][i % 5]
  return {
    id: `${i.toString(16).padStart(8, '0')}-${skies[i % skies.length]}`, path: `C:\\Users\\sam\\Documents\\Wallpapers\\${['coast', 'ridge', 'forest'][i % 3]}\\${['harbour', 'pier', 'north gate', 'dune', 'fjord'][i % 5]}-${i + 1}.jpg`,
    width, height, size: 2e6 + i, at: now - i * 9e6, colours: [[parseInt(top, 16), 0.4], [parseInt(low, 16), 0.35], [parseInt(ground, 16), 0.25]],
  }
})

const commands: Record<string, (a: any) => unknown> = {
  wallpaper: () => ({ stamp: 1, pixels: Array.from({ length: 400 }, (_, i) => (i % 3 ? 0x28435c : 0xd88f7a)) }),
  code_list: () => code,
  config_dir: () => 'C:\\Users\\sam\\AppData\\Roaming\\Alula',
  emoji_custom: () => [],
  apps_list: () => names.map((name) => ({ id: name, name, path: `C:\\Program Files\\${name}\\${name}.exe` })),
  windows_list: () => [['harbour.fig', 'Figma'], ['mock.ts, alula', 'Visual Studio Code'], ['general, Harbour', 'Discord'], ['Alula, Wikipedia', 'Microsoft Edge'], ['Spotify Premium', 'Spotify'], ['Downloads', 'File Explorer'], ['pier.blend', 'Blender']].map(([title, app], i) => ({ hwnd: i + 1, title, path: `C:\\${app}.exe`, minimized: i === 6 })),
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
  walls_list: () => walls,
  walls_folder: () => 'C:\\Users\\sam\\Documents\\Wallpapers',
  wall_set: ({ path }) => console.info('wallpaper', path),
  clipboard_read: () => 'copied text',
  log: ({ text }) => console.info(text),
}

export const call = (command: string, args: any) => commands[command]?.(args)

export function demo(view = 'search') {
  document.body.style.background = `center/cover url("${art('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#28435c"/><stop offset=".55" stop-color="#d88f7a"/><stop offset="1" stop-color="#3a2a36"/></linearGradient></defs><path fill="url(#a)" d="M0 0h160v90H0z"/><circle cx="112" cy="44" r="9" fill="#ffe3bd"/><path fill="#33283a" d="M0 66l28-20 24 17 30-26 34 28 20-12 24 14v23H0z"/></svg>')}")`
  emit('open', { view, glass: false, x: 0, y: 0, width: innerWidth, height: innerHeight })
}
;(globalThis as any).demo = demo
