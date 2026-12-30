/** `tones` go from light to dark. */
export type Emoji = { char: string; name: string; words: string; group: string; tones?: string[] }

const ZWJ = '\u200d'
/** Last emoji version Twemoji covers. */
const ART_VERSION = 17
const EMOJI = /\p{RGI_Emoji}/gv

export function artUrl(char: string): string {
  // ZWJ sequences keep FE0F in Twemoji file names, except the eye in a speech bubble.
  const plain = char.includes(ZWJ) && !char.startsWith('\u{1f441}') ? char : char.replaceAll('\ufe0f', '')
  return `${import.meta.env.BASE_URL}twemoji/${[...plain].map((c) => c.codePointAt(0)!.toString(16)).join('-')}.svg`
}

export function split(text: string): { emoji: boolean; text: string }[] {
  const out: { emoji: boolean; text: string }[] = []
  let at = 0
  for (const m of text.matchAll(EMOJI)) {
    if (m.index > at) out.push({ emoji: false, text: text.slice(at, m.index) })
    out.push({ emoji: true, text: m[0] })
    at = m.index + m[0].length
  }
  if (at < text.length) out.push({ emoji: false, text: text.slice(at) })
  return out
}

export const isEmoji = (text: string) => {
  const parts = split(text)
  return parts.length === 1 && parts[0].emoji
}

/** By the group numbers of emojibase. */
const GROUPS = ['Smileys', 'People', '', 'Nature', 'Food', 'Travel', 'Activities', 'Objects', 'Symbols', 'Flags']

let loaded: Promise<Emoji[]> | undefined

export function loadEmoji(): Promise<Emoji[]> {
  return (loaded ??= Promise.all([import('emojibase-data/en/data.json'), import('emojibase-data/en/shortcodes/github.json')]).then(([data, codes]) => {
    const short = codes.default as unknown as Record<string, string | string[]>
    return (data.default as any[])
      .filter((e) => e.group !== undefined && e.group !== 2 && e.version <= ART_VERSION)
      .sort((a, b) => a.group - b.group || a.order - b.order)
      .map((e) => ({
        char: e.emoji,
        name: e.label,
        words: [...(e.tags ?? []), ...[short[e.hexcode] ?? []].flat()].join(' '),
        group: GROUPS[e.group],
        tones: e.skins?.filter((s: any) => typeof s.tone === 'number').map((s: any) => s.emoji),
      }))
  }))
}
