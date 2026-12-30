import { argbFromHex, DynamicScheme, Hct, hexFromArgb, QuantizerCelebi, Score, Variant } from '@material/material-color-utilities'
import { call } from './api.ts'
import type { Settings, Theme } from './types.ts'

export const THEMES: Record<string, Theme> = {
  paper: { scheme: 'light', bg: '#ffffff', text: '#000000', accent: '#000000' },
  ink: { scheme: 'dark', bg: '#1a1a1a', text: '#ffffff', accent: '#ffffff' },
  jay: { scheme: 'dark', bg: '#2b2226', text: '#f6eeec', accent: '#7cc0f5' },
  kingfisher: { scheme: 'dark', bg: '#0c2f3b', text: '#e8f5f4', accent: '#ff9f5c' },
  flamingo: { scheme: 'light', bg: '#fbdad8', text: '#4a1626', accent: '#b01d4f' },
  lapwing: { scheme: 'dark', bg: '#1d2b23', text: '#eef3e8', accent: '#cdaaf2' },
  heron: { scheme: 'light', bg: '#d7e0e8', text: '#18242f', accent: '#2f5987' },
  goldfinch: { scheme: 'dark', bg: '#33261b', text: '#fcf2e0', accent: '#f9cc4d' },
}

export function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', '').slice(0, 6).padEnd(6, '0'), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

export const isHex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)

/** `pixels` are 0xRRGGBB. */
export const seedOf = (pixels: number[]) => hexFromArgb(Score.score(QuantizerCelebi.quantize(pixels.map((p) => (p | 0xff000000) >>> 0), 128))[0])

/** Null if the desktop is a plain colour. */
export async function wallpaperSeed(): Promise<string | null> {
  const known = JSON.parse(localStorage.getItem('wallpaper') ?? 'null')
  const found = await call<{ stamp: number; pixels: number[] } | null>('wallpaper', { known: known?.stamp ?? 0 })
  if (!found) return null
  if (!found.pixels.length) return known?.seed ?? null
  const seed = seedOf(found.pixels)
  localStorage.setItem('wallpaper', JSON.stringify({ stamp: found.stamp, seed }))
  return seed
}

const ROLES = {
  '--surface-low': 'surfaceContainerLow',
  '--surface': 'surfaceContainer',
  '--surface-high': 'surfaceContainerHigh',
  '--surface-highest': 'surfaceContainerHighest',
  '--on-surface': 'onSurface',
  '--on-surface-variant': 'onSurfaceVariant',
  '--outline': 'outline',
  '--outline-variant': 'outlineVariant',
  '--primary': 'primary',
  '--on-primary': 'onPrimary',
  '--primary-container': 'primaryContainer',
  '--on-primary-container': 'onPrimaryContainer',
  '--secondary': 'secondary',
  '--secondary-container': 'secondaryContainer',
  '--on-secondary-container': 'onSecondaryContainer',
  '--tertiary': 'tertiary',
  '--inverse-surface': 'inverseSurface',
  '--inverse-on-surface': 'inverseOnSurface',
} as const

export function roles(seed: string, dark: boolean, palette = 'auto'): Record<keyof typeof ROLES, string> {
  const source = Hct.fromInt(argbFromHex(seed))
  const named = Variant[palette.toUpperCase().replaceAll('-', '_') as keyof typeof Variant]
  const scheme = new DynamicScheme({ sourceColorHct: source, variant: named ?? (source.chroma < 12 ? Variant.NEUTRAL : Variant.TONAL_SPOT), contrastLevel: 0, isDark: dark })
  return Object.fromEntries(Object.entries(ROLES).map(([css, role]) => [css, hexFromArgb(scheme[role])])) as Record<keyof typeof ROLES, string>
}

export type ThemeChoice = string | Partial<Theme> | [string, string]

/** A name, a [light, dark] pair, or the colours themselves. */
export function pickTheme(choice: ThemeChoice, extra: Record<string, Theme>, day: boolean, wallpaper: string | null): Theme {
  const auto = day ? THEMES.paper : THEMES.ink
  if (Array.isArray(choice)) return pickTheme(choice[day ? 0 : 1], extra, day, wallpaper)
  if (typeof choice === 'object') return { ...auto, ...choice }
  if (choice === 'wallpaper') return { ...auto, seed: wallpaper ?? '#6f7f9e' }
  return { ...THEMES, ...extra }[choice] ?? auto
}

export function themeVars(theme: Theme, look: Settings['look']): Record<string, string> {
  const seed = isHex(look.accent) ? look.accent : theme.seed
  const role = roles(seed ?? theme.accent, theme.scheme === 'dark', look.palette)
  const accent = theme.seed ? role['--primary'] : (seed ?? theme.accent)
  return {
    ...role,
    '--bg': theme.seed ? role['--surface'] : theme.bg,
    '--text': theme.seed ? role['--on-surface'] : theme.text,
    '--accent': accent,
    '--on-accent': contrast(accent, '#000000') > contrast(accent, '#ffffff') ? '#000000' : '#ffffff',
    '--solid': `${100 - look.glass * 0.55}%`,
    '--font': `${look.font ? `"${look.font.replace(/["\\;{}]/g, '')}", ` : ''}"Geologica Variable", "Segoe UI", sans-serif`,
    'color-scheme': theme.scheme,
  }
}
