const all = await alula.emoji()

alula.source('emoji', {
  name: 'Emoji',
  prefix: ':',
  symbol: 'mood',
  button: true,
  grid: true,

  items: (text) =>
    all
      .filter((e) => text.split(' ').every((word) => ` ${e.name} ${e.words}`.includes(` ${word}`)))
      .map((e) => ({
        title: e.name,
        icon: e.char,
        group: text ? '' : e.group,
        actions: [
          { label: 'Paste', run: () => alula.clipboard.paste(e.char) },
          { label: 'Copy', key: 'Shift+Enter', stay: true, run: () => alula.copy(e.char) },
        ],
      })),
})

alula.set({ hotkeys: { 'Ctrl+Alt+E': 'emoji' } })
