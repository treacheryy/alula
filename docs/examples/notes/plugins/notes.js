const FOLDER = '~/Notes'

alula.source('notes', {
  name: 'Notes',
  prefix: '!',
  symbol: 'notes',
  button: true,
  note: 'There are no notes yet',

  items: async (text) => {
    const files = await alula.files.list(FOLDER)
    const found = files.filter((f) => alula.match(text, f.name))
    const notes = found.map((f) => ({
      title: f.name.replace(/\.md$/, ''),
      icon: 'symbol:draft',
      preview: (el) => {
        el.style.cssText = 'padding: 12px 16px; white-space: pre-wrap; font-size: 14px'
        void alula.files.read(f.path).then((body) => (el.textContent = body))
      },
      run: () => alula.open(f.path),
    }))
    if (!text) return notes
    return [...notes, { title: `New note: ${text}`, icon: 'symbol:add', run: () => create(text) }]
  },
})

async function create(name) {
  await alula.files.write(`${FOLDER}/${name}.md`, '')
  return `Made ${name}.md`
}
