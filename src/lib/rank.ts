export type Hit = { score: number; hits: number[] }

const boundary = (text: string, i: number) => {
  if (i === 0) return true
  const [prev, cur] = [text[i - 1], text[i]]
  return /[\s\-_./\\()[\]]/.test(prev) || (prev === prev.toLowerCase() && cur !== cur.toLowerCase())
}

/** 0 to 100, or null if the letters aren't all there in order. */
export function match(query: string, text: string): Hit | null {
  const q = query.toLowerCase()
  const t = text.toLowerCase()
  if (!q) return { score: 0, hits: [] }
  const range = (from: number) => Array.from({ length: q.length }, (_, i) => from + i)
  if (t === q) return { score: 100, hits: range(0) }
  if (t.startsWith(q)) return { score: 90 - Math.min(10, (t.length - q.length) / 4), hits: range(0) }

  for (let at = t.indexOf(q, 1); at >= 0; at = t.indexOf(q, at + 1))
    if (boundary(text, at)) return { score: 78 - Math.min(10, at / 4), hits: range(at) }

  // Initials: vsc finds Visual Studio Code
  const initials: number[] = []
  for (let i = 0; i < t.length && initials.length < q.length; i++)
    if (t[i] === q[initials.length] && boundary(text, i)) initials.push(i)
  if (initials.length === q.length && q.length > 1) return { score: 70, hits: initials }

  const inside = t.indexOf(q)
  if (inside > 0) return { score: 52 - Math.min(10, inside / 4), hits: range(inside) }

  const hits: number[] = []
  let score = 34
  let from = 0
  for (const c of q) {
    if (c === ' ') continue
    const at = t.indexOf(c, from)
    if (at < 0) return null
    if (hits.length && at > from && !boundary(text, at)) score -= 3 + Math.min(6, at - from)
    hits.push(at)
    from = at + 1
  }
  return score > 8 ? { score, hits } : null
}

type Usage = Record<string, [count: number, last: number]>

const read = <T>(key: string, or: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '') ?? or
  } catch {
    return or
  }
}

const usage: Usage = read('usage', {})
const picks: Record<string, string> = read('picks', {})
const DAY = 86_400_000

const store = () => {
  localStorage.setItem('usage', JSON.stringify(usage))
  localStorage.setItem('picks', JSON.stringify(picks))
}

/** 0 if never used, up to 20. */
export function habit(id: string, now = Date.now()): number {
  const u = usage[id]
  if (!u) return 0
  return Math.min(20, Math.log2(1 + u[0]) * 4 * 0.5 ** ((now - u[1]) / (10 * DAY)))
}

export const picked = (query: string) => picks[query.toLowerCase()]
export const recent = () => Object.keys(usage).sort((a, b) => habit(b) - habit(a))

export function remember(id: string, query: string) {
  usage[id] = [(usage[id]?.[0] ?? 0) + 1, Date.now()]
  if (query) picks[query.toLowerCase()] = id
  const keys = Object.keys(picks)
  if (keys.length > 500) delete picks[keys[0]]
  store()
}
