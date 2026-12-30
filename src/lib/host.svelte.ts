import { call, message } from './api.ts'
import { cfg } from './settings.svelte.ts'
import type { Item, Outcome, Source } from './types.ts'

export const host = $state({
  open: false,
  query: '',
  toast: '',
  /** Don't close on blur, the colour picker needs the pointer. */
  hold: false,
  /** Screenshot behind the window, in CSS px from its corner. */
  glass: null as null | { url: string; x: number; y: number; width: number; height: number },
  /** Cache buster for window thumbnails. */
  shots: 0,
  ask: null as null | { label: string; answer: (text: string | null) => void },
})

type State = { source: string; item?: Item; sources: Record<string, Source> }

/** Filled in by the parts that know. */
export const hooks: {
  close: () => void
  go: (source: string) => void
  back: () => void
  refresh: (source?: string) => void
  state: () => State
  present: (outcome: Exclude<Outcome, void | string>, title: string) => void
} = { close: () => {}, go: () => {}, back: () => {}, refresh: () => {}, state: () => ({ source: 'search', sources: {} }), present: () => {} }

let fade: ReturnType<typeof setTimeout> | undefined

export function toast(text: string) {
  host.toast = text
  clearTimeout(fade)
  fade = setTimeout(() => (host.toast = ''), cfg.now.general.toast)
}

/** Reads a line of text in the search box. Null on Escape. */
export function ask(label: string, initial = ''): Promise<string | null> {
  host.ask?.answer(null)
  const before = host.query
  return new Promise((resolve) => {
    host.query = initial
    host.ask = {
      label,
      answer(text) {
        host.ask = null
        host.query = before
        resolve(text)
      },
    }
  })
}

export const log = (text: string) => call('log', { text: `${new Date().toLocaleTimeString('sv')} ${text}` })

/** File and line of an error in a script. */
const where = (e: unknown) => /(?:config\.js|plugins\/[^\s:)]+):\d+/.exec((e as Error)?.stack ?? '')?.[0]

/** Already logged since the last reload. */
export const told = new Set<string>()

/** Goes to alula.log and on screen. */
export function report(e: unknown, from?: string) {
  const text = [where(e) ?? from, message(e)].filter(Boolean).join(': ')
  if (host.open) toast(text)
  if (told.has(text)) return
  told.add(text)
  void log(text)
  if (!host.open) void call('notify', { title: 'Alula', body: text })
}

export async function attempt(work: () => unknown): Promise<boolean> {
  try {
    await work()
    return true
  } catch (e) {
    report(e)
    return false
  }
}

export const copy = async (text: string) => {
  await call('copy_text', { text, paste: false })
  toast('Copied')
}

export const paste = (text: string) => call('copy_text', { text, paste: true })
