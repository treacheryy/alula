import defaults from '../defaults.json'
import { STYLES } from '../styles/index.ts'
import { toCss, type Curve } from './curve.ts'
import { repairMotion, still } from './motion.ts'
import { pickTheme, themeVars, wallpaperSeed } from './themes.ts'
import type { Config, Settings, Style, Theme } from './types.ts'

export function merge<T>(base: T, over: any): T {
  if (over === undefined) return base
  if (!base || !over || typeof base !== 'object' || typeof over !== 'object' || Array.isArray(base) || Array.isArray(over)) return over
  const out: any = { ...base }
  for (const k of Object.keys(over)) if (k !== '__proto__') out[k] = merge(out[k], over[k])
  return out
}

/** What config.js and plugins add. */
class Registry {
  curves: Record<string, Curve> = $state.raw({})
  themes: Record<string, Theme> = $state.raw({})
  styles: Record<string, Style> = $state.raw({})
  symbols: Record<string, string> = $state.raw({})
  overrides: Config = $state.raw({})
}
export const registry = new Registry()

const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Options in `value` that don't exist. Empty defaults and these three take any name. */
export const unknown = (value: object, known: Record<string, any> = defaults, path = ''): string[] =>
  Object.entries(value).flatMap(([name, v]) => {
    if (!(name in known)) return [path + name]
    const inner = known[name]
    const open = ['hotkeys', 'keys', 'prefixes'].includes(name) || !plain(inner) || !Object.keys(inner).length
    return !open && plain(v) ? unknown(v, inner, `${path}${name}.`) : []
  })

/** Follows `extends`. */
export function resolve(name: string, styles: Record<string, Style>, seen: string[] = []): { config: Config; css: string } {
  const style = styles[name] ?? styles.square
  const base = style.extends && !seen.includes(style.extends) ? resolve(style.extends, styles, [...seen, name]) : { config: {}, css: '' }
  return { config: merge(base.config, style.config), css: `${base.css}\n${style.css ?? ''}` }
}

const effective = $derived.by(() => {
  const code = registry.overrides
  const style = resolve(code.style ?? defaults.style, { ...STYLES, ...registry.styles })
  const all = merge(merge(defaults as unknown as Settings, style.config), code)
  return { settings: { ...all, motion: repairMotion(all.motion, registry.curves) } as Settings, css: style.css }
})

/** defaults < style < code */
export const cfg = {
  get now(): Settings {
    return effective.settings
  },
  get css(): string {
    return effective.css
  },
}

const day = matchMedia('(prefers-color-scheme: light)')
let isDay = $state(day.matches)
day.addEventListener('change', () => (isDay = day.matches))

let seed: string | null = $state(JSON.parse(localStorage.getItem('wallpaper') ?? 'null')?.seed ?? null)
export const readWallpaper = async () => (seed = (await wallpaperSeed()) ?? seed)

export const theme = {
  get now() {
    return pickTheme(cfg.now.look.theme, registry.themes, isDay, seed)
  },
}

/** Call during component init. */
export function paint() {
  const sheet = document.head.appendChild(document.createElement('style'))
  $effect(() => {
    // Its own layer and scope, so style.css wins whatever the selector.
    sheet.textContent = `@layer alula { @scope (.alula) {${cfg.css}} }`
  })
  $effect(() => {
    if (cfg.now.look.theme === 'wallpaper') void readWallpaper()
  })
  $effect(() => {
    const { look, motion } = cfg.now
    const style = document.documentElement.style
    for (const [k, v] of Object.entries(themeVars(theme.now, look))) style.setProperty(k, v)
    const off = still(motion)
    for (const name of ['select', 'view'] as const) {
      const m = motion.moments[name]
      style.setProperty(`--ease-${name}`, toCss(m.curve))
      style.setProperty(`--time-${name}`, off ? '0ms' : `${Math.round(m.duration / motion.speed)}ms`)
    }
  })
}
