import outlines from './shapes.json'

const made: Record<string, string> = {}

/** Every outline has the same number of points and starts at the top, so clip-path transitions morph between them. */
export function outline(name: string): string {
  const points = (outlines as Record<string, number[]>)[name] ?? outlines.circle
  return (made[name] ??= `polygon(${Array.from({ length: points.length / 2 }, (_, i) => `${points[i * 2] / 10}% ${points[i * 2 + 1] / 10}%`).join(',')})`)
}
