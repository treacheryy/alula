import type { Item, Sizes } from './types.ts'

export type Box = { item: Item; i: number; x: number; y: number; w: number; h: number }
export type Arranged = { boxes: Box[]; labels: { text: string; y: number }[]; height: number }

export function arrange(items: Item[], width: number, s: Sizes, cell?: { w: number; h: number }): Arranged {
  const boxes: Box[] = []
  const labels: Arranged['labels'] = []
  const columns = cell ? Math.max(1, Math.floor((width + s.gap) / (cell.w + s.gap) + 1e-6)) : 1
  const unit = cell ? (width + s.gap) / columns : width
  let [y, column, group] = [0, 0, '']
  let tallest = 0
  const wrap = () => {
    if (tallest) y += tallest + s.gap
    column = tallest = 0
  }
  items.forEach((item, i) => {
    const span = cell ? Math.min(columns, item.span ?? 1) : 1
    const h = cell ? cell.h : s.image && item.icon?.startsWith('clip:') ? s.image : s.row
    const heading = !!s.label && !!item.group && item.group !== group
    if (heading || column + span > columns) wrap()
    if (heading) {
      labels.push({ text: item.group!, y })
      y += s.label
    }
    group = item.group ?? ''
    boxes.push({ item, i, x: column * unit, y, w: cell ? unit * span - s.gap : width, h })
    column += span
    tallest = Math.max(tallest, h)
  })
  return { boxes, labels, height: boxes.length ? y + tallest : 0 }
}

/** Lists wrap around at the ends, grids don't. */
export function step(boxes: Box[], at: number, to: 'up' | 'down' | 'left' | 'right'): number {
  const from = boxes[at]
  if (!from) return 0
  if (to === 'left') return Math.max(0, at - 1)
  if (to === 'right') return Math.min(boxes.length - 1, at + 1)
  const down = to === 'down'
  const beyond = boxes.filter((b) => (down ? b.y > from.y : b.y < from.y))
  if (!beyond.length) return boxes.some((b) => b.i !== at && b.y === from.y) ? at : down ? 0 : boxes.length - 1
  const row = down ? Math.min(...beyond.map((b) => b.y)) : Math.max(...beyond.map((b) => b.y))
  const middle = from.x + from.w / 2
  const off = (b: Box) => Math.abs(b.x + b.w / 2 - middle)
  return beyond.filter((b) => b.y === row).reduce((a, b) => (off(b) < off(a) ? b : a)).i
}
