import { tick } from 'svelte'
import { MODULES } from '../sources/index.ts'
import { call } from './api.ts'
import { named } from './catalog.svelte.ts'
import { hooks, host, report } from './host.svelte.ts'
import { cfg } from './settings.svelte.ts'
import type { Source } from './types.ts'

/** Leads to a module that isn't on. */
export const isOff = (action: unknown, sources: Record<string, Source>) => typeof action === 'string' && action in MODULES && !(action in sources)

/** Rust handles sources, send: and type: itself. The rest comes back to trigger(). */
export function bind(sources: Record<string, Source>) {
  const usable = Object.entries(cfg.now.hotkeys).filter(([, action]) => !isOff(action, sources))
  const binds = usable.map(([keys, action]) => {
    if (typeof action === 'function') return [keys, 'code']
    return [keys, action === 'none' ? '' : action && action in sources ? `show:${action}` : action]
  })
  void call<string[]>('keys_set', { binds }).then((bad) => bad?.forEach((keys) => report(`${keys} or the keys it sends can't be read`, 'hotkeys')))
}

/** open:<target>, run:<command line>, or a result by id or name. */
export async function trigger(action: string) {
  const [, verb, rest] = /^(open|run):(.+)$/s.exec(action) ?? []
  if (verb === 'open') return call('open', { target: rest, admin: false })
  if (verb === 'run') return call('terminal', { command: rest })
  const item = named(action)
  if (!item) throw new Error(`Nothing is called "${action}"`)
  const [first] = item.actions
  const out = await first.run()
  if (typeof out === 'string') return call('notify', { title: item.title, body: out })
  if (!out) return host.open && !first.stay ? hooks.close() : undefined
  if (!host.open) await call('show', { view: 'search' })
  for (let i = 0; i < 50 && !host.open; i++) await new Promise((r) => setTimeout(r, 10))
  await tick()
  hooks.present(out, item.title)
}
