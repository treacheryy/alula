import { clamp } from './curve.ts'

/** 0 to 1 each. */
type Stage = { pop: number; stretch: number; fall: number }

const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Only eases in, the animation's own curve does the settling. */
const flowing = (from: number, x: number) => {
  const t = clamp((x - from) / (1 - from), 0, 1)
  return t * t * (2 - t)
}

export const stage = (q: number): Stage => ({ pop: 1 - (1 - clamp(q / 0.36, 0, 1)) ** 2, stretch: flowing(0.08, q), fall: flowing(0.24, q) })

const EDGE = 18
const ARC = 8

/** Outline of the drop as a clip-path. Percent plus px, so it fits while the panel resizes. */
export function drop({ pop, stretch, fall }: Stage, width: number, radius: number, corner: number): string {
  const c = radius + (corner - radius) * stretch
  // No room for a waist yet.
  const room = clamp((stretch * (width - 2 * radius)) / (5 * radius), 0, 1)
  const waist = radius * 0.62 * Math.sin(Math.PI * stretch) * room
  const out: string[] = []
  const add = (share: number, px: number, down: number, y: number) =>
    out.push(`calc(${(50 + share * pop).toFixed(2)}% + ${(px * pop).toFixed(2)}px) calc(${(down * 100 * pop).toFixed(2)}% + ${(radius + (y - radius) * pop).toFixed(2)}px)`)
  // One drop high at first, the panel's height at the end.
  const foot = 2 * radius * (1 - fall)
  const edge = (from: number, to: number, bottom: boolean) => {
    for (let i = 0; i <= EDGE; i++) {
      const u = from + ((to - from) * i) / EDGE
      const thin = waist * Math.cos((Math.PI * u) / 2) ** 2
      add(u * stretch * 50, -u * stretch * c, bottom ? fall : 0, bottom ? foot - thin : thin)
    }
  }
  const arc = (side: 1 | -1, bottom: boolean, start: number) => {
    for (let i = 1; i < ARC; i++) {
      const a = start + (Math.PI / 2) * (i / ARC)
      add(side * stretch * 50, -side * stretch * c + Math.cos(a) * c, bottom ? fall : 0, (bottom ? foot - c : c) + Math.sin(a) * c)
    }
  }
  edge(-1, 1, false)
  arc(1, false, -Math.PI / 2)
  arc(1, true, 0)
  edge(1, -1, true)
  arc(-1, true, Math.PI / 2)
  arc(-1, false, Math.PI)
  return `polygon(${out.join(',')})`
}

const running = new WeakMap<Element, () => void>()

export function stop(panel: Element) {
  running.get(panel)?.()
  running.delete(panel)
}

/**
 * Runs the drop on a panel. `at` maps progress to a stage.
 * Per frame and not as keyframes, because the panel can change size halfway.
 */
export function flow(panel: HTMLElement, at: (p: number) => number, clock: Animation) {
  const bar = panel.querySelector<HTMLElement>('.bar')
  const looks = getComputedStyle(panel)
  const radius = Math.min(bar?.offsetHeight ?? 48, panel.offsetHeight, panel.offsetWidth) / 2
  const corner = Math.min(radius, parseFloat(looks.borderTopLeftRadius) || 0)
  // clip-path cuts off the panel's shadow too, so the parent draws one.
  const around = looks.boxShadow === 'none' ? null : panel.parentElement
  // Icon and buttons follow the ends of the drop, text gets uncovered.
  const parts = [...(bar?.children ?? [])] as HTMLElement[]
  let frame = 0

  const clear = () => {
    cancelAnimationFrame(frame)
    for (const el of [panel, ...parts]) el.style.clipPath = el.style.transform = ''
    if (around) around.style.filter = ''
  }
  const draw = () => {
    const p = clock.effect!.getComputedTiming().progress
    if (typeof p !== 'number') return clear()
    const s = stage(at(p))
    const width = panel.offsetWidth
    const middle = (part: HTMLElement) => width / 2 - (part.offsetLeft + part.offsetWidth / 2)
    const away = parts.map((part, i) => (part.matches('.input') && i === 0 ? 0 : middle(i === parts.length - 1 ? part : parts[0])))
    panel.style.clipPath = drop(s, width, radius, corner)
    parts.forEach((part, i) => {
      const shift = `translateX(${away[i] * (1 - s.stretch)}px)`
      const text = part.matches('.input')
      part.style.transform = text ? shift : `${shift} scale(${i === 0 ? s.pop : smooth(0.35, 1, s.stretch)})`
      if (text) part.style.clipPath = `inset(-9px ${100 - 100 * smooth(0.3, 1, s.stretch)}% -9px -9px)`
    })
    // Keep the shape after closing, stop() clears it.
    if (clock.playState !== 'finished') frame = requestAnimationFrame(draw)
  }
  if (around) around.style.filter = 'drop-shadow(0 1px 5px rgb(0 0 0 / 0.36))'
  running.set(panel, clear)
  draw()
}
