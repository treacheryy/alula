import { match } from './rank.ts'
import { oklab, parseColor } from './text.ts'

/** colours: 0xRRGGBB and the share of the picture, largest first. */
export type Wall = { id: string; path: string; width: number; height: number; size: number; at: number; colours: [number, number][] }

/** Lightness, chroma and hue of one of the main colours. */
type Shade = { l: number; c: number; h: number; a: number; b: number; share: number }

export type Picture = Wall & {
  name: string
  folder: string
  shades: Shade[]
  main: Shade
  /** #rrggbb of `main`. */
  tint: string
  /** Averages over the picture, from 0. */
  light: number
  vivid: number
}

const hexOf = (rgb: number) => `#${rgb.toString(16).padStart(6, '0')}`

export function picture(wall: Wall): Picture {
  const shades = wall.colours.map(([rgb, share]): Shade => {
    const [l, a, b] = oklab([rgb >> 16, (rgb >> 8) & 255, rgb & 255])
    return { l, a, b, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360, share }
  })
  const weight = (s: Shade) => s.share * (0.03 + s.c)
  const at = shades.reduce((best, s, i) => (weight(s) > weight(shades[best]) ? i : best), 0)
  const all = shades.reduce((n, s) => n + s.share, 0) || 1
  const parts = wall.path.split('\\')
  return {
    ...wall,
    name: parts.at(-1)!.replace(/\.\w+$/, ''),
    folder: parts.at(-2) ?? '',
    shades,
    main: shades[at],
    tint: hexOf(wall.colours[at][0]),
    light: shades.reduce((n, s) => n + s.l * s.share, 0) / all,
    vivid: shades.reduce((n, s) => n + s.c * s.share, 0) / all,
  }
}

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const strong = (s: Shade) => clamp((s.c - 0.03) / 0.03)

/** 1 between the two hues, 0 from 10 degrees outside. */
const hue = (from: number, to: number) => (s: Shade) => {
  const middle = (from + to) / 2
  const off = Math.abs(((s.h - middle + 540) % 360) - 180)
  return strong(s) * clamp(1 - (off - (to - from) / 2) / 10)
}
const but = (fn: (s: Shade) => number, not: (s: Shade) => boolean) => (s: Shade) => (not(s) ? 0 : fn(s))

const brown = (s: Shade) => s.l < 0.58 && s.c < 0.115
const pale = (s: Shade) => s.l > 0.74 && s.c < 0.13

/** How much a shade is that colour, the colour of its swatch, and the share that counts as a match. */
export const COLOURS: Record<string, { shown: string; is: (s: Shade) => number; least: number }> = {
  red: { shown: '#e5352b', is: but(hue(8, 38), (s) => pale(s) || (brown(s) && s.c < 0.08)), least: 0.05 },
  orange: { shown: '#f5862a', is: but(hue(42, 72), brown), least: 0.05 },
  yellow: { shown: '#f7d02c', is: but(hue(78, 112), brown), least: 0.05 },
  green: { shown: '#3fa34d', is: hue(118, 166), least: 0.05 },
  teal: { shown: '#1fa7a5', is: hue(172, 218), least: 0.05 },
  blue: { shown: '#2f6fe0', is: hue(224, 278), least: 0.05 },
  purple: { shown: '#8a4fd8', is: hue(284, 322), least: 0.05 },
  pink: { shown: '#f07ab8', is: (s) => Math.max(hue(330, 364)(s), pale(s) ? hue(0, 45)(s) : 0), least: 0.05 },
  brown: { shown: '#7a4f33', is: (s) => (brown(s) ? hue(30, 90)(s) : 0), least: 0.12 },
  black: { shown: '#111111', is: (s) => clamp((0.3 - s.l) / 0.06) * clamp((0.06 - s.c) / 0.02), least: 0.4 },
  grey: { shown: '#8c8c8c', is: (s) => clamp((0.035 - s.c) / 0.01) * (s.l > 0.3 && s.l < 0.88 ? 1 : 0), least: 0.35 },
  white: { shown: '#ffffff', is: (s) => clamp((s.l - 0.86) / 0.04) * clamp((0.05 - s.c) / 0.02), least: 0.25 },
}

const shareOf = (p: Picture, is: (s: Shade) => number) => p.shades.reduce((n, s) => n + s.share * is(s), 0)

type Test = (p: Picture) => number
const yes = (test: (p: Picture) => boolean): Test => (p) => Number(test(p))

const WORDS: Record<string, Test> = {
  dark: (p) => clamp((0.45 - p.light) * 4),
  light: (p) => clamp((p.light - 0.65) * 4),
  vivid: (p) => clamp((p.vivid - 0.09) * 10),
  pastel: (p) => (p.light > 0.7 && p.vivid > 0.025 && p.vivid < 0.1 ? p.light : 0),
  mono: yes((p) => p.shades.every((s) => s.c < 0.03)),
  '8k': yes((p) => p.width >= 7680 || p.height >= 4320),
  '4k': yes((p) => p.width >= 3840 || p.height >= 2160),
  '2k': yes((p) => p.width >= 2560 || p.height >= 1440),
  hd: yes((p) => p.width >= 1920 || p.height >= 1080),
  wide: yes((p) => p.width / p.height >= 2),
  portrait: yes((p) => p.height > p.width),
  landscape: yes((p) => p.width > p.height),
}
const SAME: Record<string, string> = {
  gray: 'grey', cyan: 'teal', violet: 'purple', bright: 'light', colourful: 'vivid', colorful: 'vivid', ultrawide: 'wide', vertical: 'portrait', '1080p': 'hd', '1440p': '2k', monochrome: 'mono',
}

/** Around a colour, closest first. */
const near = (hex: string): Test => {
  const [l, a, b] = oklab(parseColor(hex)!)
  return (p) => {
    const share = shareOf(p, (s) => clamp(1 - Math.hypot((s.l - l) * 0.8, s.a - a, s.b - b) / 0.13))
    return share > 0.04 ? share : 0
  }
}

/**
 * Every word has to fit: a colour, one of WORDS, or part of the file or folder name. A minus in front leaves it out.
 * `css` turns other colour names into #rrggbb.
 */
export function search(all: Picture[], text: string, css: (word: string) => string | null = () => null): Picture[] {
  let found = all.map((p) => ({ p, score: 1 }))
  for (const raw of text.toLowerCase().split(/\s+/).filter(Boolean)) {
    const out = raw.length > 1 && raw[0] === '-'
    const typed = out ? raw.slice(1) : raw
    const word = SAME[typed] ?? typed
    const named = (p: Picture) => Math.max(match(typed, p.name)?.score ?? 0, (match(typed, p.folder)?.score ?? 0) * 0.9)
    const inName: Test = (p) => (named(p) > 45 ? named(p) / 100 : 0)
    const colour = COLOURS[word]
    const hex = parseColor(word) ? word : null
    let test: Test
    if (colour)
      test = (p) => {
        const share = shareOf(p, colour.is)
        return Math.max(share >= colour.least ? share : 0, inName(p) * 0.5)
      }
    else if (hex) test = near(hex)
    else if (WORDS[word]) test = (p) => Math.max(WORDS[word](p), inName(p) * 0.5)
    else {
      const other = found.some((f) => inName(f.p)) ? null : css(word)
      test = other ? near(other) : (p) => named(p) / 100
    }
    found = found.map((f) => ({ p: f.p, score: out ? (test(f.p) ? 0 : f.score) : f.score * test(f.p) })).filter((f) => f.score > 0)
  }
  return found.sort((a, b) => b.score - a.score).map((f) => f.p)
}

const HUES = Object.values(COLOURS).slice(0, 9)

/**
 * In the order of COLOURS, red to white. A picture goes by the colour that covers most of it, or by lightness if less
 * than an eighth has any. Lightness runs back and forth so neighbours look alike.
 */
function rainbow(p: Picture): number {
  const cover = HUES.map(({ is }) => shareOf(p, is))
  if (cover.reduce((n, c) => n + c, 0) < 0.12) return HUES.length + p.light
  const felt = HUES.map(({ is }) => p.shades.reduce((n, s) => n + s.share * is(s) * (0.05 + s.c), 0))
  const at = felt.indexOf(Math.max(...felt))
  return at + (at % 2 ? 1 - p.light : p.light) * 0.999
}

/** Same order for the same seed. */
const shuffled = (p: Picture, seed: number) => {
  const n = Math.sin(parseInt(p.id.slice(0, 8), 16) * 1e-3 + seed * 1e4) * 1e4
  return n - Math.floor(n)
}

export const SORTS: Record<string, { name: string; by: (p: Picture, seed: number) => number | string }> = {
  colour: { name: 'Colour', by: rainbow },
  newest: { name: 'Newest', by: (p) => -p.at },
  brightness: { name: 'Brightness', by: (p) => p.light },
  name: { name: 'Name', by: (p) => p.name },
  size: { name: 'Size', by: (p) => -p.width * p.height },
  shuffle: { name: 'Shuffle', by: shuffled },
}

const letters = new Intl.Collator(undefined, { numeric: true })

export function sorted(list: Picture[], sort: string, seed = 0): Picture[] {
  const { by } = SORTS[sort] ?? SORTS.colour
  const keys = new Map(list.map((p) => [p, by(p, seed)]))
  return [...list].sort((p, q) => {
    const [a, b] = [keys.get(p)!, keys.get(q)!]
    return typeof a === 'string' ? letters.compare(a, b as string) : a - (b as number)
  })
}
