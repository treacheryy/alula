import { expect, test } from 'vitest'

globalThis.localStorage = { getItem: () => null, setItem() {} } as unknown as Storage
const { COLOURS, picture, search, sorted } = await import('./walls.ts')

const wall = (name: string, colours: [number, number][], more = {}) =>
  picture({ id: name.length.toString(16).padStart(16, '0'), path: `C:\\Walls\\${name}.jpg`, width: 1920, height: 1080, size: 1, at: 0, colours, ...more })

const all = [
  wall('coast/beach'.replace('/', '\\'), [[0x5a96dc, 0.6], [0xe8d3a8, 0.4]], { at: 3, width: 3840, height: 2160 }),
  wall('forest\\pines', [[0x1d3b22, 0.7], [0x4f8f3a, 0.3]], { at: 2 }),
  wall('forest\\blue tit', [[0x4f8f3a, 0.95], [0x2f6fe0, 0.02]], { at: 1 }),
  wall('city\\neon', [[0x120a1c, 0.7], [0xe0218a, 0.2], [0x3a6cf0, 0.1]], { at: 5, width: 1440, height: 3040 }),
  wall('city\\fog 10', [[0xd9d9d9, 0.8], [0x8c8c8c, 0.2]], { at: 4 }),
  wall('city\\fog 9', [[0x202020, 1]], { at: 6 }),
]
const names = (text: string, css?: (w: string) => string | null) => search(all, text, css).map((p) => p.name)

test('every swatch is its own colour and no other', () => {
  for (const [name, { shown }] of Object.entries(COLOURS)) {
    const [shade] = wall('x', [[parseInt(shown.slice(1), 16), 1]]).shades
    const hits = Object.entries(COLOURS).filter(([, c]) => c.is(shade) > 0.5)
    expect(hits.map(([n]) => n), shown).toEqual([name])
  }
})

test('wallpapers by colour, words and name', () => {
  // The bird has too little blue, but it is called that.
  expect(names('blue')).toEqual(['beach', 'blue tit', 'neon'])
  expect(names('pink')).toEqual(['neon'])
  expect(names('green forest')).toEqual(['blue tit', 'pines'])
  expect(names('#5a96dc')[0]).toBe('beach')
  expect(names('dark').slice(0, 2).sort()).toEqual(['fog 9', 'neon'])
  expect(names('dark -pink')).not.toContain('neon')
  expect(names('mono')).toEqual(['fog 10', 'fog 9'])
  expect(names('4k')).toEqual(['beach', 'neon'])
  expect(names('portrait')).toEqual(['neon'])
  expect(names('nothing like it')).toEqual([])
})

test('CSS colour names count unless a file is called that', () => {
  const css = (w: string) => ({ deeppink: '#ff1493', beach: '#ff0000' })[w] ?? null
  expect(names('deeppink', css)).toEqual(['neon'])
  expect(names('beach', css)).toEqual(['beach'])
})

test('sorting', () => {
  const by = (sort: string, seed = 0) => sorted(all, sort, seed).map((p) => p.name)
  expect(by('newest')[0]).toBe('fog 9')
  expect(by('name').slice(2, 4)).toEqual(['fog 9', 'fog 10'])
  expect(by('brightness').at(-1)).toBe('fog 10')
  expect(by('colour').slice(-2)).toEqual(['fog 9', 'fog 10'])
  expect(by('size')[0]).toBe('beach')
  expect(by('nonsense')).toEqual(by('colour'))
})

test('colours go from red to white like the buttons', () => {
  const list = Object.entries(COLOURS).map(([name, { shown }]) => wall(name, [[parseInt(shown.slice(1), 16), 1]]))
  const names = list.map((p) => p.name)
  expect(sorted(list.reverse(), 'colour').map((p) => p.name)).toEqual(names)
})

test('a dark photo goes by its colour, a logo on black stays with black', () => {
  const list = [wall('logo', [[0x0a0a0a, 0.95], [0xe5352b, 0.05]]), wall('night forest', [[0x0a0a0a, 0.7], [0x2c5a34, 0.3]]), wall('blue', [[0x2f6fe0, 1]])]
  expect(sorted(list, 'colour').map((p) => p.name)).toEqual(['night forest', 'blue', 'logo'])
})
