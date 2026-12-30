import { call, listen } from '../lib/api.ts'
import { GROUPS, KAOMOJI, loadEmoji, searchEmoji, SYMBOLS, toned, type Emoji } from '../lib/emoji.ts'
import { copy, paste } from '../lib/host.svelte.ts'
import { cfg } from '../lib/settings.svelte.ts'
import type { Action, Item, Source } from '../lib/types.ts'

let all: Emoji[] = $state.raw([])
let mine: string[] = $state.raw([])
let recent: string[] = $state(JSON.parse(localStorage.getItem('emoji') ?? '[]'))

async function start() {
  const files = async () => (mine = await call<string[]>('emoji_custom'))
  await listen('code', files)
  await files()
  all = await loadEmoji()
}

function used(key: string) {
  recent = [key, ...recent.filter((r) => r !== key)].slice(0, 32)
  localStorage.setItem('emoji', JSON.stringify(recent))
}

function pick(char: string, key = char): Action[] {
  return [
    { label: 'Paste', run: () => (used(key), paste(char)) },
    { label: 'Copy', key: 'Shift+Enter', stay: true, run: () => (used(key), copy(char)) },
  ]
}

const cell = (id: string, title: string, char: string, group: string, more: Partial<Item> = {}): Item => ({ id: `${group}:${id}`, title, icon: char, group, kind: 'Emoji', fleeting: true, actions: pick(char, id), ...more })

function emojiItem(e: Emoji, group: string): Item {
  const char = toned(e, cfg.now.emoji.tone)
  const item = cell(e.char, e.name[0].toUpperCase() + e.name.slice(1), char, group)
  if (e.tones?.length === 5)
    item.actions.push({
      label: 'Skin tones', key: 'Ctrl+T', symbol: 'front_hand', stay: true,
      run: () =>
        [e.char, ...e.tones!].map((c, tone) => ({
          ...cell(`${e.char}${tone}`, item.title, c, 'Skin tones'),
          actions: pick(c, e.char),
        })),
    })
  return item
}

const fileItem = (file: string, group: string): Item => ({
  id: `${group}:file:${file}`, title: file.replace(/\.\w+$/, '').replace(/[-_]/g, ' '), icon: `emoji:${file}`, group, kind: 'Emoji', fleeting: true,
  actions: [
    { label: 'Paste', run: () => (used(`file:${file}`), call('copy_emoji', { file, paste: true })) },
    { label: 'Copy', key: 'Shift+Enter', stay: true, run: async () => (await call('copy_emoji', { file, paste: false }), 'Copied') },
  ],
})

function find(text: string, tab: string): Item[] {
  if (text) return [...mine.map((f) => fileItem(f, '')).filter((i) => i.title.toLowerCase().includes(text.toLowerCase())), ...searchEmoji(all, text).slice(0, cfg.now.limits.emoji).map((e) => emojiItem(e, ''))]
  const byChar = new Map(all.map((e) => [e.char, e]))
  const lists: [string, () => Item[]][] = [
    ['Recent', () => recent.map((r) => (r.startsWith('file:') ? fileItem(r.slice(5), 'Recent') : byChar.has(r) ? emojiItem(byChar.get(r)!, 'Recent') : cell(r, r, r, 'Recent')))],
    ['Yours', () => mine.map((f) => fileItem(f, 'Yours'))],
    ...GROUPS.map((g): [string, () => Item[]] => [g.name, () => all.filter((e) => e.group === g.id).map((e) => emojiItem(e, g.name))]),
    ['Text', () => SYMBOLS.flatMap(([name, chars]) => chars.split(' ').map((c) => cell(c, c, c, name, { kind: name })))],
    ['Kaomoji', () => KAOMOJI.map((c) => cell(c, c, c, 'Kaomoji', { span: 4, kind: 'Kaomoji' }))],
  ]
  return lists.filter(([name]) => !tab || tab === name).flatMap(([, items]) => items())
}

export const emoji: Source = {
  id: 'emoji',
  name: 'Emoji',
  symbol: 'add_reaction',
  start,
  tabs: [{ id: '', name: 'All' }, ...[...GROUPS.map((g) => g.name), 'Text', 'Kaomoji'].map((name) => ({ id: name, name }))],
  find,
}
