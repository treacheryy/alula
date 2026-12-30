import { expect, test } from 'vitest'
import { arrange, step } from './arrange.ts'
import { artUrl, isEmoji, loadEmoji, searchEmoji, split, toned } from './emoji.ts'
import { colorForms, fill, parseColor, parseTimer, password, timeIn, TRANSFORMS } from './text.ts'
import { contrast, THEMES } from './themes.ts'
import type { Item, Sizes } from './types.ts'
import outlines from '../ui/shapes.json'

const store = new Map<string, string>()
globalThis.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as Storage
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }) as unknown as MediaQueryList
const { habit, match, picked, remember } = await import('./rank.ts')
const { cfg, registry, unknown } = await import('./settings.svelte.ts')
const { named, pool, scripted } = await import('./catalog.svelte.ts')

test('ranking puts the obvious app first', () => {
  const best = (q: string, names: string[]) => names.map((n) => [match(q, n)?.score ?? -1, n] as const).sort((a, b) => b[0] - a[0])[0][1]
  const apps = ['Visual Studio Code', 'Visual Studio 2026', 'Vivaldi', 'Discord', 'Disk Cleanup', 'Microsoft Store', 'Spotify']
  expect(best('vsc', apps)).toBe('Visual Studio Code')
  expect(best('code', apps)).toBe('Visual Studio Code')
  expect(best('disc', apps)).toBe('Discord')
  expect(best('store', apps)).toBe('Microsoft Store')
  expect(best('sptfy', apps)).toBe('Spotify')
  expect(match('xyz', 'Spotify')).toBeNull()
  expect(match('vsc', 'Visual Studio Code')!.hits).toEqual([0, 7, 14])
})

test('usage raises an item and is learned per query', () => {
  expect(habit('a')).toBe(0)
  remember('a', 'Foo')
  remember('a', '')
  expect(habit('a')).toBeGreaterThan(5)
  expect(habit('a', Date.now() + 40 * 86_400_000)).toBeLessThan(1)
  expect(picked('foo')).toBe('a')
})

test('misspelt options are found, free names are not', () => {
  expect(unknown({ stile: 'x', look: { palce: 'top', sizes: { row: 1, rwo: 2 } }, motion: { fel: '' } })).toEqual(['stile', 'look.palce', 'look.sizes.rwo', 'motion.fel'])
  expect(unknown({ hotkeys: { F1: 'none' }, layout: { any: [] }, aliases: { x: 'y' }, look: { theme: { bg: '#000000' } }, limits: { files: 3 } })).toEqual([])
})

test('config names results by id or title, and scorers have the last word', () => {
  const find = (q: string) => pool('actions')(q).map((i) => i.id)
  expect(named('lock')?.id).toBe('cmd:lock')
  expect(named('Edit config.js')?.id).toBe('cmd:edit')
  expect(find('lock')[0]).toBe('cmd:lock')
  registry.overrides = { hidden: ['LOCK'], aliases: { 'Shut down': 'zz' }, limits: { recent: 3 } }
  expect(cfg.now.limits).toMatchObject({ recent: 3, results: 14 })
  expect(find('lock')).not.toContain('cmd:lock')
  expect(find('zz')).toEqual(['cmd:shutdown'])
  scripted.scorers.push((item, q, score) => (item.id === 'cmd:sleep' && q === 'zz' ? 500 : score))
  expect(find('zz')[0]).toBe('cmd:sleep')
  registry.overrides = {}
  scripted.scorers.length = 0
})

test('emoji files, splitting and search', async () => {
  expect(artUrl('❤️')).toBe('/twemoji/2764.svg')
  expect(artUrl('👩‍❤️‍👨')).toBe('/twemoji/1f469-200d-2764-fe0f-200d-1f468.svg')
  expect(split('hi 👋🏽!').map((p) => p.text)).toEqual(['hi ', '👋🏽', '!'])
  expect(isEmoji('🏳️‍🌈')).toBe(true)
  expect(isEmoji('12')).toBe(false)
  const all = await loadEmoji()
  expect(all.length).toBeGreaterThan(1800)
  expect(searchEmoji(all, 'fire')[0].char).toBe('🔥')
  expect(searchEmoji(all, 'heart')[0].char).toBe('❤️')
  expect(searchEmoji(all, 'thumbs up')[0].char).toMatch(/^👍/)
  expect(searchEmoji(all, ':joy:').map((e) => e.char)).toContain('😂')
  const wave = all.find((e) => e.name === 'waving hand')!
  expect(toned(wave, 3)).toBe('👋🏽')
})

test('every emoji in the picker has Twemoji art', async () => {
  const { existsSync } = await import('node:fs')
  if (!existsSync('public/twemoji')) return
  const chars = (await loadEmoji()).flatMap((e) => [e.char, ...(e.tones ?? [])])
  expect(chars.filter((c) => !existsSync(`public${artUrl(c)}`))).toEqual([])
})

test('colours', () => {
  expect(parseColor('#f80')).toEqual([255, 136, 0])
  expect(parseColor('hsl(32, 100%, 50%)')!.map(Math.round)).toEqual([255, 136, 0])
  expect(parseColor('facade')).toBeNull()
  expect(parseColor('#hello')).toBeNull()
  const forms = Object.fromEntries(colorForms([255, 136, 0]).map((f) => [f.label, f.value]))
  expect(forms.Hex).toBe('#ff8800')
  expect(forms.HSL).toBe('hsl(32, 100%, 50%)')
  expect(colorForms([255, 255, 255])[3].value).toMatch(/^oklch\(1\.000 0\.000/)
})

test('timers and time zones', () => {
  expect(parseTimer('10m tea')).toEqual({ seconds: 600, label: 'tea' })
  expect(parseTimer('1h30m')).toEqual({ seconds: 5400, label: 'Timer' })
  expect(parseTimer('90 seconds stretch')).toEqual({ seconds: 90, label: 'stretch' })
  expect(parseTimer('tea')).toBeNull()
  expect(parseTimer('5 monkeys')).toBeNull()
  expect(timeIn('tokyo', new Date('2026-01-01T00:00:00Z'))!.time).toMatch(/9/)
  expect(timeIn('nowhere')).toBeNull()
})

test('transforms and snippets', async () => {
  const run = Object.fromEntries(TRANSFORMS)
  expect(run['camelCase']('Hello big world')).toBe('helloBigWorld')
  expect(run['snake_case']('helloBigWorld')).toBe('hello_big_world')
  expect(run['Base64 decode'](await run['Base64 encode']('héllo 👋'))).toBe('héllo 👋')
  expect(run['Drop URL tracking']('https://a.b/?utm_source=x&id=2&fbclid=z')).toBe('https://a.b/?id=2')
  expect(run['Drop URL tracking']('https://a.b/?utm_source=x&utm_medium=y#top')).toBe('https://a.b/#top')
  expect(await run['SHA-256']('abc')).toMatch(/^ba7816bf/)
  expect(await fill('{clipboard} {nope} {constructor}', async () => 'x')).toBe('x {nope} {constructor}')
  expect(password(24)).toHaveLength(24)
})

test('theme text and accents are readable', () => {
  for (const t of Object.values(THEMES)) {
    expect(contrast(t.text, t.bg), t.name).toBeGreaterThan(7)
    expect(contrast(t.accent, t.bg), t.name).toBeGreaterThan(4.5)
  }
})

test('rows, grids and the arrow keys in them', () => {
  const sizes = { row: 40, gap: 0, label: 20, image: 0 } as Sizes
  const items = (n: number, group = '') => Array.from({ length: n }, (_, i) => ({ id: group + i, title: '', group, actions: [] }) as Item)
  const rows = arrange([...items(2, 'a'), ...items(1, 'b')], 300, sizes)
  expect(rows.boxes.map((b) => b.y)).toEqual([20, 60, 120])
  expect(rows.height).toBe(160)
  expect(step(rows.boxes, 0, 'up')).toBe(2)
  expect(step(rows.boxes, 2, 'down')).toBe(0)
  const grid = arrange(items(5), 90, sizes, { w: 30, h: 30 })
  expect(grid.boxes.map((b) => [b.x, b.y])).toEqual([[0, 0], [30, 0], [60, 0], [0, 30], [30, 30]])
  expect(step(grid.boxes, 1, 'down')).toBe(4)
  expect(step(grid.boxes, 2, 'down')).toBe(4)
  expect(step(grid.boxes, 4, 'down')).toBe(4)
})

test('shapes can morph into each other', () => {
  expect(new Set(Object.values(outlines).map((points) => points.length)).size).toBe(1)
})
