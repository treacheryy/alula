import { flow, stop } from './liquid.ts'
import { bez, clamp, fromCss, isCurve, sampler, settle, spring, type Curve } from './curve.ts'

/** Values while the launcher is open. */
const REST = { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0, tilt: 0, blur: 0, wipe: 0, split: 0, iris: 0, liquid: 0, gather: 0 }

export type Prop = keyof typeof REST

/** `away` is the hidden value. `start` and `span` are fractions of the duration. */
export type Track = { prop: Prop; away: number; start: number; span: number; curve?: Curve }
/** With `run` a script animates the element itself. */
export type Moment = { duration: number; stagger: number; curve: Curve; tracks: Track[]; run?: (el: HTMLElement, index: number) => Animation | void }

export const MOMENTS = ['open', 'close', 'list', 'view', 'select', 'press'] as const

export type MomentName = (typeof MOMENTS)[number]
export type Motion = { feel: string; speed: number; respectSystem: boolean; moments: Record<MomentName, Moment> }

const track = (prop: Prop, away: number, start = 0, span = 1, curve?: Curve): Track => ({ prop, away, start, span, ...(curve && { curve }) })
const moment = (duration: number, curve: Curve, tracks: Track[], stagger = 0): Moment => ({ duration, stagger, curve, tracks })

const soft = bez(0.16, 1, 0.3, 1)
const quick = bez(0.2, 0, 0, 1)
const leave = bez(0.4, 0, 1, 0.6)

export const BOUNCE: Curve = {
  kind: 'bezier',
  knots: [
    { x: 0, y: 0, ix: 0, iy: 0, ox: 0.13, oy: 0 },
    { x: 0.38, y: 1, ix: 0.29, iy: 0.55, ox: 0.46, oy: 0.76 },
    { x: 0.72, y: 1, ix: 0.64, iy: 0.76, ox: 0.77, oy: 0.93 },
    { x: 0.9, y: 1, ix: 0.85, iy: 0.93, ox: 0.93, oy: 0.985 },
    { x: 1, y: 1, ix: 0.97, iy: 0.985, ox: 1, oy: 1 },
  ],
}

export const CURVES: Record<string, Curve> = {
  Linear: bez(0, 0, 1, 1),
  Soft: soft,
  Quick: quick,
  'Ease in': bez(0.5, 0, 0.9, 0.4),
  'Ease in and out': bez(0.65, 0, 0.35, 1),
  Overshoot: bez(0.34, 1.56, 0.64, 1),
  'Pull back': bez(0.36, -0.4, 0.3, 1.1),
  Spring: spring(320, 22),
  Wobble: spring(260, 10),
  Bounce: BOUNCE,
}

const spr = (stiffness: number, damping: number, tracks: Track[], stagger = 0) => {
  const curve = spring(stiffness, damping) as Curve & { kind: 'spring' }
  return moment(Math.round(settle(curve) * 1000), curve, tracks, stagger)
}

const spatial = bez(0.38, 1.21, 0.22, 1)
const lively = bez(0.42, 1.67, 0.21, 0.9)
const plain = bez(0.3, 0, 0.6, 1)

export const FEELS: Record<string, Motion['moments']> = {
  Plain: {
    open: moment(160, quick, [track('wipe', 100)]),
    close: moment(100, leave, [track('wipe', 100)]),
    list: moment(0, quick, []),
    view: moment(120, quick, []),
    select: moment(110, quick, []),
    press: moment(110, quick, [track('x', 6)]),
  },
  Expressive: {
    open: moment(450, bez(0.05, 0.7, 0.1, 1), [track('iris', 100), track('y', -14)]),
    close: moment(220, bez(0.3, 0, 0.8, 0.15), [track('iris', 100)]),
    list: moment(500, spatial, [track('gather', 100)]),
    view: moment(500, spatial, []),
    select: moment(350, lively, []),
    press: moment(350, lively, [track('scale', 0.97)]),
  },
  Liquid: {
    open: spr(130, 19, [track('liquid', 100), track('scale', 0.6)]),
    close: moment(380, bez(0.42, 0, 0.5, 0.92), [track('liquid', 100), track('scale', 0.6)]),
    list: spr(230, 21, [track('gather', 100)]),
    view: moment(520, spatial, []),
    select: moment(380, lively, []),
    press: moment(350, lively, [track('scale', 0.97)]),
  },
  Spring: {
    open: spr(420, 26, [track('scale', 0)]),
    close: moment(160, leave, [track('scale', 0)]),
    list: spr(420, 28, [track('gather', 100)]),
    view: spr(400, 30, []),
    select: spr(520, 32, []),
    press: spr(600, 20, [track('scale', 0.96)]),
  },
  Bounce: {
    open: moment(620, BOUNCE, [track('wipe', 100)]),
    close: moment(200, leave, [track('wipe', 100)]),
    list: moment(480, BOUNCE, [track('gather', 100)]),
    view: moment(420, BOUNCE, []),
    select: moment(320, BOUNCE, []),
    press: moment(320, BOUNCE, [track('scale', 0.95)]),
  },
  Elastic: {
    open: spr(280, 17, [track('scale', 0)]),
    close: moment(220, bez(0.36, -0.6, 0.8, 0.4), [track('scale', 0)]),
    list: spr(320, 16, [track('gather', 100)]),
    view: spr(320, 15, []),
    select: spr(420, 20, []),
    press: spr(500, 12, [track('scale', 0.94)]),
  },
  Unfold: {
    open: moment(460, soft, [track('tilt', -90)]),
    close: moment(180, leave, [track('tilt', -90)]),
    list: moment(340, soft, [track('tilt', -90)], 30),
    view: moment(320, soft, []),
    select: moment(220, soft, []),
    press: moment(200, soft, [track('tilt', 14)]),
  },
  Swing: {
    open: spr(260, 23, [track('rotate', -28), track('scale', 0)]),
    close: moment(190, leave, [track('rotate', 16), track('scale', 0)]),
    list: spr(320, 22, [track('gather', 100), track('rotate', -3)]),
    view: spr(320, 22, []),
    select: spr(460, 28, []),
    press: spr(520, 16, [track('rotate', -0.8)]),
  },
  Shutter: {
    open: moment(380, soft, [track('split', 100)]),
    close: moment(200, leave, [track('split', 100)]),
    list: moment(320, soft, [track('split', 100)], 26),
    view: moment(300, soft, []),
    select: moment(200, soft, []),
    press: moment(180, soft, [track('x', 8)]),
  },
  Fade: {
    open: moment(160, plain, [track('opacity', 0)]),
    close: moment(120, plain, [track('opacity', 0)]),
    list: moment(140, plain, [track('opacity', 0)]),
    view: moment(140, plain, [track('opacity', 0)]),
    select: moment(120, quick, []),
    press: moment(120, quick, [track('opacity', 0.7)]),
  },
  None: Object.fromEntries(MOMENTS.map((k) => [k, moment(0, bez(0, 0, 1, 1), [])])) as Motion['moments'],
}

export const defaultMotion = (feel = 'Plain'): Motion => ({ feel, speed: 1, respectSystem: true, moments: structuredClone(FEELS[feel] ?? FEELS.Plain) })

function style(values: Partial<Record<Prop, number>>): Keyframe {
  const v = (p: Prop) => values[p] ?? REST[p]
  const has = (...p: Prop[]) => p.some((k) => k in values)
  const frame: Keyframe = {}
  if (has('opacity')) frame.opacity = clamp(v('opacity'), 0, 1)
  if (has('x', 'y', 'scale', 'rotate', 'tilt', 'gather')) {
    // --y is the row's bottom edge, so at 100% it sits right under the field.
    const up = has('gather') ? ` translateY(calc(var(--y, 0px) * ${-v('gather') / 100}))` : ''
    frame.transform = `perspective(1100px) translate(${v('x')}px, ${v('y')}px)${up} rotateX(${v('tilt')}deg) rotate(${v('rotate')}deg) scale(${Math.max(0, v('scale'))})`
  }
  // Rows slide under each other, so they need a background.
  if (has('gather')) frame.backgroundColor = 'var(--sheet, transparent)'
  // -99px keeps the shadow outside the box.
  if (has('wipe')) frame.clipPath = `inset(-99px -99px ${v('wipe') > 0.01 ? `${v('wipe')}%` : '-99px'})`
  if (has('split')) frame.clipPath = `inset(${v('split') > 0.01 ? `${v('split') / 2}%` : '-99px'} -99px)`
  // 150% reaches the corners from the field.
  if (has('iris')) frame.clipPath = `circle(${Math.max(0, 150 - v('iris') * 1.5)}% at 50% min(50%, 27px))`
  if (has('blur')) frame.filter = `blur(${Math.max(0, v('blur'))}px)`
  return frame
}

export function valuesAt(m: Moment, p: number, leaving = false): Partial<Record<Prop, number>> {
  const out: Partial<Record<Prop, number>> = {}
  for (const t of m.tracks) {
    const eased = sampler(t.curve ?? m.curve)(clamp((p - t.start) / Math.max(0.001, t.span), 0, 1))
    const rest = REST[t.prop]
    out[t.prop] = leaving ? rest + (t.away - rest) * eased : t.away + (rest - t.away) * eased
  }
  return out
}

/** Keyframes, so curves CSS has no easing for still run on the compositor. */
export function bake(m: Moment, leaving = false): Keyframe[] {
  const steps = clamp(Math.round(m.duration / 10), 8, 90)
  const curves = m.tracks.map((t) => sampler(t.curve ?? m.curve))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const values: Partial<Record<Prop, number>> = {}
    m.tracks.forEach((t, n) => {
      const eased = curves[n](clamp((i / steps - t.start) / Math.max(0.001, t.span), 0, 1))
      const rest = REST[t.prop]
      values[t.prop] = leaving ? rest + (t.away - rest) * eased : t.away + (rest - t.away) * eased
    })
    return style(values)
  })
}

const baked = new WeakMap<Moment, Keyframe[]>()

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const still = (motion: Motion) => motion.speed <= 0 || (motion.respectSystem && reduced())

export function play(el: Element, motion: Motion, name: MomentName, index = 0): Animation | null {
  const m = motion.moments[name]
  for (const a of el.getAnimations()) if (a.id === 'alula') a.cancel()
  if (name === 'open' || name === 'close') stop(el)
  if (still(motion)) return null
  if (m.run) {
    const own = m.run(el as HTMLElement, index) ?? null
    if (own) own.id = 'alula'
    return own
  }
  if (!m.duration || !m.tracks.length) return null
  const leaving = name === 'close'
  let frames = leaving ? undefined : baked.get(m)
  if (!frames) {
    frames = bake(m, leaving)
    if (!leaving) baked.set(m, frames)
  }
  const timing: KeyframeAnimationOptions = {
    id: 'alula',
    duration: m.duration / motion.speed,
    delay: (Math.min(index, 14) * m.stagger) / motion.speed,
    fill: leaving ? 'forwards' : 'backwards',
  }
  const clock = el.animate(frames, timing)
  if (m.tracks.some((t) => t.prop === 'liquid')) flow(el as HTMLElement, (p) => 1 - valuesAt(m, p, leaving).liquid! / 100, clock)
  return clock
}

type Rect = { x: number; y: number; w: number; h: number }

/**
 * Where the highlight is at `p` on its way between two rows. The front edge leads, the back edge catches up.
 * It never gets longer than one and a half rows, or a long way would cover the whole list.
 */
export function glide(from: Rect, to: Rect, ease: (p: number) => number, lag: number) {
  const edge = (a: number, b: number, p: number, first: boolean) => {
    const t = ease(clamp((first ? p : p - lag) / (1 - lag), 0, 1))
    // Overshoot gets huge over long distances.
    return a + (b - a) * Math.min(t, 1) + clamp((b - a) * Math.max(0, t - 1), -7, 7)
  }
  const axis = (a: number, long: number, b: number, wide: number, p: number) => {
    const forward = b + wide > a + long || b > a
    const [start, end] = [edge(a, b, p, !forward), edge(a + long, b + wide, p, forward)]
    const size = clamp(end - start, 2, Math.max(long, wide * 1.5))
    return [forward ? end - size : start, size]
  }
  return (p: number): Rect => {
    const [x, w] = axis(from.x, from.w, to.x, to.w, p)
    const [y, h] = axis(from.y, from.h, to.y, to.h, p)
    return { x, y, w, h }
  }
}

/** Moves the highlight. With `along` it rides on a row that moves by itself. */
export function slide(el: HTMLElement, to: Rect, motion: Motion, along = false) {
  const now = getComputedStyle(el)
  const [x = 0, y = 0] = now.translate.split(' ').map((n) => parseFloat(n) || 0)
  const from: Rect = along ? { ...to, y } : { x, y, w: parseFloat(now.width), h: parseFloat(now.height) }
  place(el, to)
  const m = motion.moments[along ? 'view' : 'select']
  const far = Math.abs(to.x - from.x) + Math.abs(to.y - y) + Math.abs(to.w - from.w) + Math.abs(to.h - from.h)
  if (far < 1) return
  const running = el.getAnimations().filter((a) => a.id === 'slide')
  running.forEach((a) => a.cancel())
  if (still(motion) || !m.duration) return
  // Still moving means an arrow key is held. It has to keep up with the key repeat.
  const hurry = !along && running.length > 0
  const at = glide(from, to, sampler(m.curve), along || hurry ? 0 : 0.24)
  const steps = clamp(Math.round(m.duration / 10), 8, 60)
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const { x, y, w, h } = at(i / steps)
    return { translate: `${x}px ${y}px`, width: `${w}px`, height: `${h}px` }
  })
  el.animate(frames, { id: 'slide', duration: m.duration / motion.speed / (hurry ? 3 : 1) })
}

export function place(el: HTMLElement, { x, y, w, h }: Rect) {
  Object.assign(el.style, { translate: `${x}px ${y}px`, width: `${w}px`, height: `${h}px` })
}

/** From a curve, a function, CSS text or a name. Null if it isn't one. */
export function toCurve(raw: any, own: Record<string, Curve> = {}): Curve | null {
  try {
    if (typeof raw === 'function') raw = { kind: 'samples', values: Array.from({ length: 101 }, (_, i) => Number(raw(i / 100))) }
    if (typeof raw === 'string') raw = own[raw] ?? CURVES[raw] ?? fromCss(raw)
    return isCurve(raw) ? raw : null
  } catch {
    return null
  }
}

/** Anything invalid falls back to the preset and goes to `wrong`. */
export function repairMotion(raw: any, own: Record<string, Curve> = {}, wrong: (what: string) => void = () => {}): Motion {
  const base = defaultMotion(raw?.feel)
  if (!raw || typeof raw !== 'object') return base
  if (raw.feel && !(raw.feel in FEELS)) wrong(`motion.feel has no "${raw.feel}", only ${Object.keys(FEELS).join(', ')}`)
  const num = (v: unknown, or: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : or)
  for (const [name, m] of Object.entries<any>(raw.moments ?? {})) {
    if (!MOMENTS.includes(name as MomentName)) wrong(`motion.moments has no "${name}", only ${MOMENTS.join(', ')}`)
    if (!MOMENTS.includes(name as MomentName) || !m || typeof m !== 'object') continue
    const d = base.moments[name as MomentName]
    const curveOr = <T>(value: unknown, or: T) => {
      if (value === undefined) return or
      const curve = toCurve(value, own)
      if (!curve) wrong(`motion.moments.${name} has a curve that can't be read`)
      return curve ?? or
    }
    const curve = curveOr(m.curve, d.curve)
    // A spring without a duration takes the time it needs.
    const natural = m.curve !== undefined && curve.kind === 'spring' ? settle(curve) * 1000 : d.duration
    const tracks = Array.isArray(m.tracks) ? m.tracks : d.tracks
    base.moments[name as MomentName] = {
      duration: num(m.duration, natural, 0, 5000),
      stagger: num(m.stagger, d.stagger, 0, 500),
      curve,
      tracks: tracks
        .filter((t: any) => {
          const good = t && t.prop in REST && Number.isFinite(t.away)
          if (!good) wrong(`motion.moments.${name} has a track without a known prop or a number in away: ${JSON.stringify(t)}`)
          return good
        })
        .map((t: any) => track(t.prop, t.away, num(t.start, 0, 0, 1), num(t.span, 1, 0.01, 1), curveOr<Curve | undefined>(t.curve, undefined))),
      ...(typeof m.run === 'function' && { run: m.run }),
    }
  }
  return { ...base, speed: num(raw.speed, 1, 0, 10), respectSystem: raw.respectSystem !== false }
}
