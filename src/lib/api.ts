import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'

export const native = isTauri()

const mock = !native && import.meta.env.MODE !== 'production' ? import('../dev/mock.ts') : null

export async function call<T = void>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  if (native) return invoke<T>(command, args)
  if (mock) return (await mock).call(command, args) as T
  throw new Error('Not running inside Alula')
}

export async function listen<T>(event: string, fn: (payload: T) => void): Promise<() => void> {
  if (native) return getCurrentWebviewWindow().listen<T>(event, (e) => fn(e.payload))
  if (mock) return (await mock).listen(event, fn as (p: unknown) => void)
  return () => {}
}

export const res = (kind: 'app' | 'file' | 'image' | 'clip' | 'picture' | 'window' | 'backdrop', id: string | number) =>
  native ? `http://res.localhost/${kind}/${encodeURIComponent(id)}` : `${import.meta.env.BASE_URL}dev/${kind}/${encodeURIComponent(id)}`

export const message = (e: unknown) => (e instanceof Error ? e.message : String(e))
