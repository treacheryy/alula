import { mount, unmount } from 'svelte'
import { call } from '../lib/api.ts'
import { toast } from '../lib/host.svelte.ts'
import { cfg } from '../lib/settings.svelte.ts'
import { ago, colorForms, parseColor } from '../lib/text.ts'
import type { Action, Clip, Item, Source } from '../lib/types.ts'
import Editor from '../ui/Editor.svelte'

const use = (clip: Clip, plain: boolean, paste: boolean) => call('clip_use', { id: clip.id, plain, paste })

function edit(clip: Clip) {
  return {
    title: 'Edit clip',
    mount(target: HTMLElement) {
      const editor = mount(Editor, { target, props: { clip } })
      return () => void unmount(editor)
    },
  }
}

function actions(c: Clip): Action[] {
  const out: Action[] = [{ label: 'Paste', run: () => use(c, false, true) }]
  if (c.rich || c.kind === 'files') out.push({ label: 'Paste plain', key: 'Shift+Enter', symbol: 'format_clear', run: () => use(c, true, true) })
  out.push({ label: 'Copy', key: 'Ctrl+C', stay: true, run: () => use(c, false, false).then(() => toast('Copied')) })
  if (c.kind === 'link') out.push({ label: 'Open link', key: 'Ctrl+O', symbol: 'open_in_new', run: () => call('open', { target: c.text.trim(), admin: false }) })
  if (c.kind === 'files') out.push({ label: 'Show in folder', key: 'Ctrl+O', run: () => call('reveal', { path: c.text.split('\n')[0] }) })
  if (c.ocr) out.push({ label: 'Copy text in image', key: 'Ctrl+T', symbol: 'document_scanner', stay: true, run: () => call('copy_text', { text: c.ocr, paste: false }).then(() => toast('Copied the text')) })
  if (c.kind !== 'image' && c.kind !== 'files') out.push({ label: 'Edit', key: 'Ctrl+E', stay: true, run: () => edit(c) })
  out.push({ label: c.pinned ? 'Unpin' : 'Pin', key: 'Ctrl+D', stay: true, run: () => call('clip_pin', { id: c.id, pinned: !c.pinned }) })
  out.push({ label: 'Delete', key: 'Delete', stay: true, run: () => call('clip_delete', { id: c.id }) })
  return out
}

const ICONS = { text: 'symbol:notes', link: 'symbol:link', files: 'symbol:file_copy' }

function toItem(c: Clip): Item {
  const paths = c.kind === 'files' ? c.text.split('\n') : []
  const rgb = c.kind === 'color' && parseColor(c.text)
  return {
    id: `clip:${c.id}`,
    title: c.kind === 'image' ? c.ocr.replace(/\s+/g, ' ').slice(0, 120) || `Image, ${c.width} by ${c.height}` : paths.length ? paths.map((p) => p.split('\\').pop()).join(', ') : c.text.trim().replace(/\s+/g, ' ').slice(0, 200),
    icon: c.kind === 'image' ? `clip:${c.id}` : rgb ? colorForms(rgb)[0].value : ICONS[c.kind as 'text'],
    kind: [c.pinned && 'Pinned', c.app, ago(c.at)].filter(Boolean).join(', '),
    clip: c,
    fleeting: true,
    actions: actions(c),
  }
}

export const clipboard: Source = {
  id: 'clipboard',
  name: 'Clipboard',
  symbol: 'content_paste_search',
  tabs: [
    { id: '', name: 'All' },
    { id: 'pinned', name: 'Pinned' },
    { id: 'text', name: 'Text' },
    { id: 'link', name: 'Links' },
    { id: 'image', name: 'Images' },
    { id: 'color', name: 'Colours' },
    { id: 'files', name: 'Files' },
  ],
  load: async (query, kind) => (cfg.now.clipboard.on ? (await call<Clip[]>('clips_search', { query, kind, limit: cfg.now.limits.clips })).map(toItem) : []),
}
