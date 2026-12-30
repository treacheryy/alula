import { expect, test } from 'vitest'
import { bez, fromCss, isCurve, sampler, settle, spring, toCss } from './curve.ts'
import { drop, stage } from './liquid.ts'
import { bake, BOUNCE, CURVES, defaultMotion, left, repairMotion, toCurve } from './motion.ts'

test('every curve starts at 0 and ends at 1', () => {
  for (const [name, curve] of Object.entries(CURVES)) {
    const at = sampler(curve)
    expect(at(0), name).toBeCloseTo(0, 3)
    expect(at(1), name).toBeCloseTo(1, 3)
    expect(isCurve(curve), name).toBe(true)
  }
})

test('bezier matches the CSS ease curve', () => {
  const ease = sampler(bez(0.25, 0.1, 0.25, 1))
  expect(ease(0.5)).toBeCloseTo(0.8024, 3)
  expect(sampler(bez(0, 0, 1, 1))(0.3)).toBeCloseTo(0.3, 5)
})

test('springs overshoot only when underdamped', () => {
  const peak = (c: ReturnType<typeof spring>) => Math.max(...Array.from({ length: 200 }, (_, i) => sampler(c)(i / 200)))
  expect(peak(spring(300, 10))).toBeGreaterThan(1.2)
  expect(peak(spring(300, 60))).toBeLessThanOrEqual(1)
  expect(settle({ stiffness: 300, damping: 30, mass: 1 })).toBeLessThan(1)
})

test('css round trip', () => {
  expect(toCss(bez(0.16, 1, 0.3, 1))).toBe('cubic-bezier(0.16, 1, 0.3, 1)')
  expect(fromCss('cubic-bezier(.16,1,.3,1)')).toEqual(bez(0.16, 1, 0.3, 1))
  expect(fromCss('0.2, 0, 0, 1')).toEqual(bez(0.2, 0, 0, 1))
  expect(fromCss('cubic-bezier(2,0,0,1)')).toBeNull()
  expect(fromCss('ease')).toBeNull()
  expect(fromCss('spring(220, 14)')).toEqual(spring(220, 14))
  expect(toCss(BOUNCE)).toMatch(/^linear\(0, .* 1\)$/)
})

test('baked frames end at rest when entering and away when leaving', () => {
  const fade = { duration: 160, tracks: [{ prop: 'opacity', away: 0 }] }
  const { open, close } = repairMotion({ moments: { open: fade, close: fade } }).moments
  const last = (f: Keyframe[]) => f[f.length - 1]
  expect(last(bake(open)).opacity).toBeCloseTo(1)
  expect(bake(open)[0].opacity).toBeCloseTo(0)
  expect(last(bake(close, true)).opacity).toBeCloseTo(0)
  expect(bake(close, true)[0].opacity).toBeCloseTo(1)
})

test('broken motion settings are repaired', () => {
  expect(repairMotion(null)).toEqual(defaultMotion())
  const fixed = repairMotion({ speed: 'fast', moments: { open: { duration: 99999, curve: { kind: 'bezier', knots: [] }, tracks: [{ prop: 'nope', away: 1 }, { prop: 'y', away: 5 }] } } })
  expect(fixed.speed).toBe(1)
  expect(fixed.moments.open.duration).toBe(5000)
  expect(fixed.moments.open.curve).toEqual(defaultMotion().moments.open.curve)
  expect(fixed.moments.open.tracks).toEqual([{ prop: 'y', away: 5, start: 0, span: 1 }])
  expect(fixed.moments.close).toEqual(defaultMotion().moments.close)
})

test('curves can be functions, names or CSS text', () => {
  const stairs = toCurve((t: number) => Math.floor(t * 5) / 5)!
  expect(sampler(stairs)(0.5)).toBeCloseTo(0.4)
  expect(toCurve('Bounce')).toBe(BOUNCE)
  expect(toCurve('Stairs', { Stairs: stairs })).toBe(stairs)
  expect(toCurve('cubic-bezier(.16,1,.3,1)')).toEqual(bez(0.16, 1, 0.3, 1))
  for (const bad of ['Nope', () => NaN, () => { throw 0 }, {}]) expect(toCurve(bad)).toBeNull()
})

test('mistakes in motion settings are named', () => {
  const wrong: string[] = []
  const run = () => {}
  const fixed = repairMotion({ moments: { opn: {}, open: { curve: 'spring(130, 19, 0.2)', tracks: [{ prop: 'z', away: 1 }] }, close: { run }, list: { curve: 'Nope' } } }, {}, (w) => wrong.push(w))
  expect(wrong.map((w) => /"(\w+)"|(curve)/.exec(w)?.slice(1).find(Boolean))).toEqual(['opn', 'prop', 'curve'])
  expect(fixed.moments.open.duration).toBeCloseTo(settle({ stiffness: 130, damping: 19, mass: 0.2 }) * 1000)
  expect(fixed.moments.close.run).toBe(run)
})

test('every liquid frame has the same points, and the last one is the whole panel', () => {
  // [percent, px] for x and y of each point
  const points = (q: number) =>
    [...drop(stage(q), 520, 24, 20).matchAll(/calc\(([-\d.]+)% \+ ([-\d.]+)px\)/g)].map((m) => [Number(m[1]), Number(m[2])])
  const all = [0, 0.1, 0.3, 0.6, 1, 1.15].map(points)
  expect(new Set(all.map((p) => p.length)).size).toBe(1)
  const at = (p: number[], size: number) => (p[0] * size) / 100 + p[1]
  const [xs, ys] = [0, 1].map((side) => all[4].filter((_, i) => i % 2 === side).map((p) => at(p, side ? 400 : 520)))
  expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(Math.round)).toEqual([0, 520, 0, 400])
})

test('the highlight keeps its speed when it is sent on halfway', () => {
  const ease = sampler(bez(0.2, 0, 0, 1))
  const first = { by: { x: 0, y: -49, w: 0, h: 0 }, at: 0, ms: 200, ease }
  const second = { ...first, at: 60 }
  // The first row is at 49, the second at 98.
  const y = (t: number) => (t < 60 ? 49 + left([first], t).y : 98 + left([first, second], t).y)
  const speed = (t: number) => y(t + 1) - y(t)
  expect(y(0)).toBeCloseTo(0)
  expect(Math.abs(speed(59) - speed(58))).toBeLessThan(0.1)
  expect(Math.abs(speed(60) - speed(58))).toBeLessThan(0.1)
  expect(y(260)).toBeCloseTo(98)
})

test('overshoot stays small on a long way', () => {
  const ease = sampler(bez(0.42, 1.67, 0.21, 0.9))
  const far = [{ by: { x: 0, y: -900, w: 0, h: 0 }, at: 0, ms: 200, ease }]
  expect(Math.max(...Array.from({ length: 200 }, (_, t) => left(far, t).y))).toBeCloseTo(7)
})
