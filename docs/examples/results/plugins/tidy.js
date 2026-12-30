alula.results((items, query, source) => {
  if (source !== 'search' || !query) return items
  return items
    .filter((i) => i.kind !== 'Windows settings' || query.length > 3)
    .map((i) => (i.kind === 'App' ? { ...i, kind: '', group: 'Apps' } : { ...i, group: i.group ?? 'Everything else' }))
    .sort((a, b) => Number(b.group === 'Apps') - Number(a.group === 'Apps'))
})
