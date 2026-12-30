import { svelte } from '@sveltejs/vite-plugin-svelte'
import type { Plugin } from 'postcss'
import type { Plugin as VitePlugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

/** Puts the app's own CSS in a layer, so plain rules in the user's style.css win over it. */
const layer: Plugin = {
  postcssPlugin: 'layer',
  Once(root, { AtRule }) {
    // Styles are put in the layer when they are applied.
    if (root.source?.input.file?.includes('styles')) return
    const own = new AtRule({ name: 'layer', params: 'alula', nodes: [] })
    own.append(root.nodes.filter((n) => !(n.type === 'atrule' && ['charset', 'import'].includes(n.name))))
    root.append(own)
  },
}

const samples = join(import.meta.dirname, 'src/dev')
const apps: Record<string, [colour: string, path: string]> = JSON.parse(readFileSync(join(samples, 'apps.json'), 'utf8'))

/** Photos and app icons for src/dev/mock.ts, at the addresses res() in api.ts gives. */
const sampleArt: VitePlugin = {
  name: 'sample-art',
  apply: (_, { mode }) => mode !== 'production',
  configureServer(server) {
    server.middlewares.use('/dev/picture/', (req, reply) => void reply.end(photo(basename(decodeURIComponent(req.url!)))))
    for (const kind of ['app', 'file']) server.middlewares.use(`/dev/${kind}/`, (req, reply) => void reply.setHeader('Content-Type', 'image/svg+xml').end(icon(basename(decodeURIComponent(req.url!), '.svg'))))
  },
  generateBundle() {
    Object.keys(JSON.parse(readFileSync(join(samples, 'walls.json'), 'utf8'))).forEach((name, i) => {
      const id = `${i.toString(16).padStart(8, '0')}-${name.replace('/', '-')}.jpg`
      this.emitFile({ type: 'asset', fileName: `dev/picture/${id}`, source: photo(id) })
    })
    for (const kind of ['app', 'file']) for (const name in apps) this.emitFile({ type: 'asset', fileName: `dev/${kind}/${name}.svg`, source: icon(name) })
  },
}

/** The id is a number, a dash and the file name. */
const photo = (id: string) => readFileSync(join(samples, 'walls', id.slice(9)))

const icon = (name: string) => {
  const [colour, path] = apps[name] ?? ['777', '']
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 36 36"><rect x="-6" y="-6" width="36" height="36" rx="7" fill="#${colour}"/><path fill="#fff" d="${path}"/></svg>`
}

export default defineConfig({
  plugins: [svelte(), sampleArt],
  clearScreen: false,
  css: { postcss: { plugins: [layer] } },
  server: { port: 5317, strictPort: true, watch: { ignored: ['**/src-tauri/**'] } },
  build: { target: 'chrome120', chunkSizeWarningLimit: 1500 },
  // This package leaves out file extensions, which Node does not accept.
  test: { include: ['src/**/*.test.ts'], server: { deps: { inline: ['@material/material-color-utilities'] } } },
})
