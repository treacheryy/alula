export type Emoji = { char: string; name: string; words: string; group: number; tones?: string[] }

const ZWJ = '\u200d'
/** Last emoji version Twemoji covers. */
const ART_VERSION = 17
const EMOJI = /\p{RGI_Emoji}/gv

export function artUrl(char: string): string {
  // ZWJ sequences keep FE0F in Twemoji file names, except the eye in a speech bubble.
  const plain = char.includes(ZWJ) && !char.startsWith('\u{1f441}') ? char : char.replaceAll('\ufe0f', '')
  return `/twemoji/${[...plain].map((c) => c.codePointAt(0)!.toString(16)).join('-')}.svg`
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

export const GROUPS = [
  { id: 0, name: 'Smileys' },
  { id: 1, name: 'People' },
  { id: 3, name: 'Nature' },
  { id: 4, name: 'Food' },
  { id: 5, name: 'Travel' },
  { id: 6, name: 'Activities' },
  { id: 7, name: 'Objects' },
  { id: 8, name: 'Symbols' },
  { id: 9, name: 'Flags' },
]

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
        group: e.group,
        tones: e.skins?.filter((s: any) => typeof s.tone === 'number').map((s: any) => s.emoji),
      }))
  }))
}

export const toned = (e: Emoji, tone: number) => (tone && e.tones?.[tone - 1]) || e.char

export function searchEmoji(all: Emoji[], query: string): Emoji[] {
  const terms = query.toLowerCase().replaceAll(':', '').split(/[\s_]+/).filter(Boolean)
  const scored: [number, Emoji][] = []
  for (const e of all) {
    const name = ` ${e.name.toLowerCase()} `
    const words = ` ${e.words.toLowerCase().replaceAll('_', ' ')} `
    let total = 0
    for (const t of terms) {
      const tests: [boolean, number][] = [
        [name === ` ${t} `, 12],
        [name.startsWith(` ${t}`), 8],
        [name.includes(` ${t} `), 8],
        [words.includes(` ${t} `), 6],
        [name.includes(` ${t}`), 4],
        [words.includes(` ${t}`), 3],
      ]
      const found = tests.find(([hit]) => hit)
      if (!found) {
        total = 0
        break
      }
      total += found[1]
    }
    if (total) scored.push([total, e])
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1].name.length - b[1].name.length).map((s) => s[1])
}

export const SYMBOLS: [string, string][] = [
  ['Arrows', '← ↑ → ↓ ↔ ↕ ↖ ↗ ↘ ↙ ⇐ ⇑ ⇒ ⇓ ⇔ ↩ ↪ ⟵ ⟶ ⟷ ⤴ ⤵ ↻ ↺ ➜ ➔ ➤'],
  ['Punctuation', '• · … – — ‘ ’ “ ” « » ‹ › ¡ ¿ § ¶ † ‡ ′ ″ № ‰ © ® ™ ℠'],
  ['Maths', '± × ÷ = ≠ ≈ ≡ ≤ ≥ < > ∞ √ ∛ ∑ ∏ ∫ ∂ ∆ ∇ ∈ ∉ ⊂ ⊃ ∪ ∩ ∧ ∨ ¬ ∀ ∃ ∅ ° ½ ⅓ ¼ ¾ ¹ ² ³ ⁴ ⁿ ₀ ₁ ₂ ₃'],
  ['Currency', '$ € £ ¥ ₴ ₽ ₹ ₩ ₪ ₺ ₿ ¢ ₫ ₱ ₦ ₡ ₸ ₾'],
  ['Greek', 'α β γ δ ε ζ η θ ι κ λ μ ν ξ π ρ σ τ υ φ χ ψ ω Γ Δ Θ Λ Ξ Π Σ Φ Ψ Ω'],
  ['Shapes and keys', '■ □ ▪ ▫ ▲ △ ▼ ▽ ◆ ◇ ○ ● ◉ ★ ☆ ♠ ♣ ♥ ♦ ✓ ✗ ⌘ ⌥ ⇧ ⌃ ⏎ ⌫ ⎋ ⇥ ␣'],
]

export const KAOMOJI = [
  '¯\\_(ツ)_/¯', '(╯°□°)╯︵ ┻━┻', '┬─┬ノ( º _ ºノ)', '( ͡° ͜ʖ ͡°)', 'ಠ_ಠ', '(づ｡◕‿‿◕｡)づ', '(ノ◕ヮ◕)ノ*:･ﾟ✧', '(⌐■_■)',
  'ʕ•ᴥ•ʔ', '(◕‿◕)', '(｡♥‿♥｡)', '(ಥ﹏ಥ)', '(╥﹏╥)', '(>_<)', '(^_^)', '(-_-) zzz', 'ヽ(・∀・)ﾉ', '\\(^o^)/', '(¬‿¬)', '(☞ﾟヮﾟ)☞',
  '(ᵔᴥᵔ)', '(=^･ω･^=)', '♪~ ᕕ(ᐛ)ᕗ', '٩(◕‿◕)۶', '(⊙_☉)', '(｀Д´)', '(・_・;)', '(っ˘ω˘ς )', '✌(-‿-)✌', '(ง •̀_•́)ง',
]
