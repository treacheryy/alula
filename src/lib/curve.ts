/** Handles are absolute, in the same 0..1 space as the point. */
export type Knot = { x: number; y: number; ix: number; iy: number; ox: number; oy: number }

export type Curve =
  | { kind: 'bezier'; knots: Knot[] }
  | { kind: 'spring'; stiffness: number; damping: number; mass: number }
  | { kind: 'samples'; values: number[] }

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export const bez = (x1: number, y1: number, x2: number, y2: number): Curve => ({
  kind: 'bezier',
  knots: [
    { x: 0, y: 0, ix: 0, iy: 0, ox: x1, oy: y1 },
    { x: 1, y: 1, ix: x2, iy: y2, ox: 1, oy: 1 },
  ],
})

export const spring = (stiffness: number, damping: number, mass = 1): Curve => ({ kind: 'spring', stiffness, damping, mass })

const cubic = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
}

/** Handles are clamped between their two points, otherwise one x could have two ys. */
function bezierAt(knots: Knot[], x: number): number {
  if (x <= knots[0].x) return knots[0].y
  const i = knots.findIndex((k) => k.x >= x)
  if (i < 0) return knots[knots.length - 1].y
  const [a, b] = [knots[i - 1], knots[i]]
  const x1 = clamp(a.ox, a.x, b.x)
  const x2 = clamp(b.ix, a.x, b.x)
  let [lo, hi] = [0, 1]
  for (let n = 0; n < 24; n++) {
    const mid = (lo + hi) / 2
    if (cubic(a.x, x1, x2, b.x, mid) < x) lo = mid
    else hi = mid
  }
  return cubic(a.y, a.oy, b.iy, b.y, (lo + hi) / 2)
}

function springAt(c: { stiffness: number; damping: number; mass: number }, seconds: number): number {
  const w = Math.sqrt(c.stiffness / c.mass)
  const z = c.damping / (2 * Math.sqrt(c.stiffness * c.mass))
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z)
    return 1 - Math.exp(-z * w * seconds) * (Math.cos(wd * seconds) + ((z * w) / wd) * Math.sin(wd * seconds))
  }
  return 1 - Math.exp(-w * seconds) * (1 + w * seconds)
}

/** Seconds until it stays within 0.5% of the target. */
export function settle(c: { stiffness: number; damping: number; mass: number }): number {
  let last = 0
  for (let t = 0; t < 6; t += 0.01) if (Math.abs(springAt(c, t) - 1) > 0.005) last = t
  return Math.max(0.05, last + 0.01)
}

/** Springs are stretched to their settle time. */
export function sampler(curve: Curve): (p: number) => number {
  if (curve.kind === 'bezier') return (p) => bezierAt(curve.knots, p)
  if (curve.kind === 'spring') {
    const end = settle(curve)
    return (p) => (p >= 1 ? 1 : springAt(curve, p * end))
  }
  const v = curve.values
  return (p) => {
    const at = clamp(p, 0, 1) * (v.length - 1)
    const i = Math.min(Math.floor(at), v.length - 2)
    return v[i] + (v[i + 1] - v[i]) * (at - i)
  }
}

export function toCss(curve: Curve, steps = 48): string {
  if (curve.kind === 'bezier' && curve.knots.length === 2) {
    const [a, b] = curve.knots
    return `cubic-bezier(${[clamp(a.ox, 0, 1), a.oy, clamp(b.ix, 0, 1), b.iy].map((n) => +n.toFixed(3)).join(', ')})`
  }
  const at = sampler(curve)
  return `linear(${Array.from({ length: steps + 1 }, (_, i) => +at(i / steps).toFixed(4)).join(', ')})`
}

/** Takes cubic-bezier(), four bare numbers, linear() without stop positions, or spring(stiffness, damping, mass). */
export function fromCss(text: string): Curve | null {
  const n = (text.match(/-?\d*\.?\d+/g) ?? []).map(Number)
  if (/^\s*spring\(/.test(text)) return n.length > 1 ? spring(n[0], n[1], n[2]) : null
  if (/^\s*linear\(/.test(text)) return n.length >= 2 && !text.includes('%') ? { kind: 'samples', values: n } : null
  if (n.length !== 4 || n[0] < 0 || n[0] > 1 || n[2] < 0 || n[2] > 1) return null
  return bez(n[0], n[1], n[2], n[3])
}

export function isCurve(c: unknown): c is Curve {
  if (!c || typeof c !== 'object') return false
  const v = c as Record<string, any>
  const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n)
  if (v.kind === 'spring') return num(v.stiffness) && num(v.damping) && num(v.mass) && v.stiffness > 0 && v.mass > 0 && v.damping >= 0
  if (v.kind === 'samples') return Array.isArray(v.values) && v.values.length >= 2 && v.values.every(num)
  return (
    v.kind === 'bezier' &&
    Array.isArray(v.knots) &&
    v.knots.length >= 2 &&
    v.knots.every((k: any) => k && [k.x, k.y, k.ix, k.iy, k.ox, k.oy].every(num)) &&
    v.knots.every((k: any, i: number) => i === 0 || k.x > v.knots[i - 1].x)
  )
}
