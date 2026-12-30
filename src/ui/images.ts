import { res } from '../lib/api.ts'

const KINDS = ['app', 'file', 'image', 'clip', 'picture', 'window'] as const

/** Address of the picture behind an icon. Null if it isn't one. */
export function imageOf(icon: string): string | null {
  const at = icon.indexOf(':')
  const [kind, rest] = [icon.slice(0, at), icon.slice(at + 1)]
  const known = KINDS.find((k) => k === kind)
  if (known) return rest ? res(known, rest) : null
  return /^(https?|data|blob)$/.test(kind) ? icon : null
}
