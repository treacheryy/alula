// Collects the licences of everything that ends up in the program into THIRD-PARTY.txt.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const root = join(import.meta.dirname, '..')
const args = ['metadata', '--format-version', '1', '--locked', '--filter-platform', 'x86_64-pc-windows-msvc', '--manifest-path', join(root, 'src-tauri/Cargo.toml')]
const meta = JSON.parse(execFileSync('cargo', args, { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] }))
const used = new Set(meta.resolve.nodes.map((n) => n.id))
const crates = meta.packages
  .filter((p) => used.has(p.id) && p.source)
  .map((p) => ({ name: `${p.name} ${p.version}`, license: p.license, url: p.repository, dir: dirname(p.manifest_path) }))

const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')).packages
const modules = Object.entries(lock)
  .filter(([path, p]) => path && (!p.dev || path === 'node_modules/svelte'))
  .map(([path, p]) => ({ name: `${path.replace(/.*node_modules\//, '')} ${p.version}`, license: p.license, url: '', dir: join(root, path) }))

const texts = new Map()
const all = [...crates, ...modules].sort((a, b) => a.name.localeCompare(b.name, 'en'))
for (const { name, dir } of all) {
  for (const file of existsSync(dir) ? readdirSync(dir) : []) {
    if (!/^(licen[cs]e|copying|copyright|notice|unlicense)([-._].*)?$/i.test(file) || /\.(rs|js|json)$/.test(file)) continue
    let text
    try {
      text = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n').trim()
    } catch {
      continue // some crates have a folder called LICENSES
    }
    texts.set(text, [...(texts.get(text) ?? []), name])
  }
}

const rule = '-'.repeat(80)
const art = `Emoji art
  Twemoji, https://github.com/jdecked/twemoji
  Copyright 2019 Twitter, Inc and other contributors
  CC BY 4.0, https://creativecommons.org/licenses/by/4.0/

Icons
  Material Symbols, https://github.com/google/material-design-icons
  Apache-2.0

Shapes
  rounded-polygon-qmljs, https://github.com/end-4/rounded-polygon-qmljs
  Apache-2.0`
const list = all.map((p) => [p.name, p.license, p.url].filter(Boolean).join(', ')).join('\n')
const bodies = [...texts].map(([text, names]) => `${rule}\n${[...new Set(names)].join(', ')}\n${rule}\n\n${text}`)
writeFileSync(join(root, 'THIRD-PARTY.txt'), `Alula contains the following third-party work.\n\n${art}\n\n${list}\n\n${bodies.join('\n\n')}\n`)

const bare = all.filter((p) => ![...texts.values()].some((names) => names.includes(p.name)))
console.log(`${all.length} packages, ${texts.size} licence texts. No licence file in: ${bare.map((p) => `${p.name} (${p.license})`).join(', ') || 'none'}`)
