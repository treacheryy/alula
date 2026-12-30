const library = alula.pictures(['~/Pictures'], () => alula.refresh('pictures'))
const name = (path) => path.split('\\').pop().replace(/\.\w+$/, '')

alula.source('pictures', {
  name: 'Pictures',
  prefix: '@',
  symbol: 'image',
  button: true,
  grid: { columns: 4, rows: 3, width: 860, ratio: 3 / 2 },
  layout: { cell: ['thumb'] },
  note: () => (library.left ? `Reading ${library.left} pictures` : ''),

  items: (text) =>
    library.list
      .filter((p) => alula.match(text, name(p.path)))
      .map((p) => ({
        id: p.id,
        title: name(p.path),
        subtitle: `${p.width} × ${p.height}`,
        icon: `picture:${p.id}`,
        tint: `#${p.colours[0][0].toString(16).padStart(6, '0')}`,
        actions: [
          { label: 'Open', run: () => alula.open(p.path) },
          { label: 'Set as wallpaper', key: 'Ctrl+Enter', run: () => alula.wallpaper(p.path) },
        ],
      })),
})
