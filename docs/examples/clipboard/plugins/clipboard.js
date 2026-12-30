alula.clipboard.record({ days: 14 })

alula.source('clipboard', {
  name: 'Clipboard',
  prefix: ';',
  symbol: 'content_paste_search',
  button: true,
  tabs: [
    { id: '', name: 'All' },
    { id: 'pinned', name: 'Pinned' },
    { id: 'link', name: 'Links' },
    { id: 'image', name: 'Images' },
  ],
  note: 'Nothing copied yet',

  items: async (text, tab) => {
    const clips = await alula.clipboard.history(text, { kind: tab })
    return clips.map((clip) => ({
      id: `clip:${clip.id}`,
      title: clip.text.trim().split('\n')[0] || `Image, ${clip.width} by ${clip.height}`,
      icon: clip.kind === 'image' ? `clip:${clip.id}` : (alula.colour(clip.text)?.[0].value ?? 'symbol:notes'),
      kind: clip.pinned ? 'Pinned' : clip.app,
      actions: [
        { label: 'Paste', run: () => alula.clipboard.use(clip.id) },
        { label: 'Paste plain', key: 'Shift+Enter', run: () => alula.clipboard.use(clip.id, { plain: true }) },
        { label: clip.pinned ? 'Unpin' : 'Pin', key: 'Ctrl+D', stay: true, run: () => alula.clipboard.pin(clip.id, !clip.pinned) },
        { label: 'Delete', key: 'Delete', stay: true, run: () => alula.clipboard.remove(clip.id) },
      ],
    }))
  },
})

alula.on('clip', () => alula.refresh('clipboard'))
alula.set({ hotkeys: { 'Ctrl+Alt+V': 'clipboard' } })
