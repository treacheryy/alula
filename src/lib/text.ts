export type Rgb = [number, number, number]

const hex2 = (n: number) => Math.round(n).toString(16).padStart(2, '0')

export function parseColor(text: string): Rgb | null {
  const t = text.trim().toLowerCase()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(t)
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
  }
  const fn = /^(rgb|hsl)a?\(([^)]+)\)$/.exec(t)
  if (!fn) return null
  const n = (fn[2].match(/-?[\d.]+/g) ?? []).map(Number)
  if (n.length < 3) return null
  if (fn[1] === 'rgb') return n.slice(0, 3).map((v) => Math.min(255, Math.max(0, v))) as Rgb
  const [h, s, l] = [n[0], n[1] / 100, n[2] / 100]
  const f = (offset: number) => {
    const k = (offset + h / 30) % 12
    return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))
  }
  return [f(0), f(8), f(4)]
}

/** Lightness, then green to red, then blue to yellow. */
export function oklab(rgb: Rgb): [number, number, number] {
  const lin = rgb.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4))
  const lms = [
    [0.4122214708, 0.5363325363, 0.0514459929],
    [0.2119034982, 0.6806995451, 0.1073969566],
    [0.0883024619, 0.2817188376, 0.6299787005],
  ].map((m) => Math.cbrt(m[0] * lin[0] + m[1] * lin[1] + m[2] * lin[2]))
  return [
    0.2104542553 * lms[0] + 0.793617785 * lms[1] - 0.0040720468 * lms[2],
    1.9779984951 * lms[0] - 2.428592205 * lms[1] + 0.4505937099 * lms[2],
    0.0259040371 * lms[0] + 0.7827717662 * lms[1] - 0.808675766 * lms[2],
  ]
}

export function colorForms([r, g, b]: Rgb): { label: string; value: string }[] {
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const [max, min] = [Math.max(R, G, B), Math.min(R, G, B)]
  const l = (max + min) / 2
  const d = max - min
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0
  const h = !d ? 0 : max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  const [L, a, bb] = oklab([r, g, b])
  const hue = ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360
  return [
    { label: 'Hex', value: `#${hex2(r)}${hex2(g)}${hex2(b)}` },
    { label: 'RGB', value: `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})` },
    { label: 'HSL', value: `hsl(${Math.round(h * 60)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)` },
    { label: 'OKLCH', value: `oklch(${L.toFixed(3)} ${Math.hypot(a, bb).toFixed(3)} ${hue.toFixed(1)})` },
  ]
}

/** "10m tea", "1h30m", "90 seconds" */
export function parseTimer(text: string): { seconds: number; label: string } | null {
  const size = { h: 3600, m: 60, s: 1 }
  const part = /^(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)(?![a-z])\s*/i
  let seconds = 0
  let rest = text.trim()
  for (let m; (m = part.exec(rest)); rest = rest.slice(m[0].length)) seconds += Number(m[1]) * size[m[2][0].toLowerCase() as 'h']
  seconds = Math.round(seconds)
  return seconds > 0 && seconds <= 86400 ? { seconds, label: rest.trim() || 'Timer' } : null
}

const zones = Intl.supportedValuesOf('timeZone')

export function timeIn(place: string, now = new Date()): { zone: string; time: string; day: string } | null {
  const want = place.trim().toLowerCase().replace(/\s+/g, '_')
  if (want.length < 3) return null
  const city = (z: string) => z.split('/').pop()!
  const zone = zones.find((z) => city(z).toLowerCase() === want) ?? zones.find((z) => city(z).toLowerCase().startsWith(want))
  if (!zone) return null
  const show = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { ...o, timeZone: zone }).format(now)
  return { zone: city(zone).replaceAll('_', ' '), time: show({ hour: '2-digit', minute: '2-digit' }), day: show({ weekday: 'long', day: 'numeric', month: 'long' }) }
}

export function ago(at: number, now = Date.now()): string {
  const s = Math.max(0, (now - at) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  const d = Math.floor(s / 86400)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

export const bytes = (n: number) => (n >= 2 ** 30 ? `${(n / 2 ** 30).toFixed(1)} GB` : `${Math.round(n / 2 ** 20)} MB`)

export async function fill(text: string, clipboard: () => Promise<string>, now = new Date()): Promise<string> {
  const values: Record<string, () => string | Promise<string>> = {
    date: () => now.toLocaleDateString(),
    isodate: () => now.toLocaleDateString('sv'),
    time: () => now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    uuid: () => crypto.randomUUID(),
    clipboard,
  }
  let out = ''
  let at = 0
  for (const m of text.matchAll(/\{(\w+)\}/g)) {
    out += text.slice(at, m.index) + (Object.hasOwn(values, m[1]) ? await values[m[1]]() : m[0])
    at = m.index + m[0].length
  }
  return out + text.slice(at)
}

export function password(length: number): string {
  const set = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*-_=+?'
  // Skip bytes past the last full multiple, they would bias the result.
  const limit = 256 - (256 % set.length)
  let out = ''
  while (out.length < length) for (const b of crypto.getRandomValues(new Uint8Array(length))) if (b < limit && out.length < length) out += set[b % set.length]
  return out
}

const words = (t: string) => t.replace(/([a-z\d])([A-Z])/g, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const cap = (w: string) => w[0].toUpperCase() + w.slice(1).toLowerCase()
const lines = (t: string) => t.split(/\r?\n/)
const b64 = (t: string) => btoa(Array.from(new TextEncoder().encode(t), (b) => String.fromCharCode(b)).join(''))
const unb64 = (t: string) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(t.trim()), (c) => c.charCodeAt(0)))

export const TRANSFORMS: [string, (t: string) => string | Promise<string>][] = [
  ['Trim', (t) => t.trim()],
  ['One line', (t) => t.replace(/\s+/g, ' ').trim()],
  ['UPPERCASE', (t) => t.toUpperCase()],
  ['lowercase', (t) => t.toLowerCase()],
  ['Title Case', (t) => t.toLowerCase().replace(/(^|[\s\-(“"])\p{L}/gu, (c) => c.toUpperCase())],
  ['Sentence case', (t) => t.toLowerCase().replace(/(^\s*|[.!?]\s+)\p{L}/gu, (c) => c.toUpperCase())],
  ['camelCase', (t) => words(t).map((w, i) => (i ? cap(w) : w.toLowerCase())).join('')],
  ['snake_case', (t) => words(t).join('_').toLowerCase()],
  ['kebab-case', (t) => words(t).join('-').toLowerCase()],
  ['Sort lines', (t) => lines(t).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join('\n')],
  ['Unique lines', (t) => [...new Set(lines(t))].join('\n')],
  ['Reverse lines', (t) => lines(t).reverse().join('\n')],
  ['Format JSON', (t) => JSON.stringify(JSON.parse(t), null, 2)],
  ['Minify JSON', (t) => JSON.stringify(JSON.parse(t))],
  ['Base64 encode', b64],
  ['Base64 decode', unb64],
  ['URL encode', encodeURIComponent],
  ['URL decode', decodeURIComponent],
  ['Drop URL tracking', (t) => t.replace(/([?&])(?:(?:utm_\w+|fbclid|gclid|igshid|mc_eid)=[^&#\s]*&?)+/g, '$1').replace(/[?&]+(?=#|\s|$)/g, '')],
  ['SHA-256', async (t) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), hex2).join('')],
]

export const isCode = (t: string) => /[{};]\s*$|^\s*(?:import|const|let|function|def|class|<\w+|SELECT|#include)\b/m.test(t)
