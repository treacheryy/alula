import { svelte } from '@sveltejs/vite-plugin-svelte'
import type { Plugin } from 'postcss'
import type { Plugin as VitePlugin } from 'vite'
import { defineConfig } from 'vitest/config'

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

/** Pictures for the wallpapers in src/dev/mock.ts. */
const scenery: VitePlugin = {
  name: 'scenery',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/dev/wall/', (req, reply) => {
      const [n, top, low, ground] = req.url!.slice(1).split('-')
      const at = (k: number) => 20 + ((parseInt(n, 16) * 37 + k * 53) % 50)
      reply.setHeader('Content-Type', 'image/svg+xml')
      reply.end(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice"><linearGradient id="a" x2="0" y2="1"><stop stop-color="#${top}"/><stop offset="1" stop-color="#${low}"/></linearGradient><path fill="url(#a)" d="M0 0h160v90H0z"/><circle cx="${at(1) * 2}" cy="${at(2) * 0.6 + 8}" r="${at(3) / 6 + 3}" fill="#fff" opacity=".55"/><path fill="#${ground}" opacity=".55" d="M0 ${at(4) + 12}L40 ${at(5)} 85 ${at(6) + 14} 120 ${at(7)} 160 ${at(8) + 10}V90H0z"/><path fill="#${ground}" d="M0 ${at(5) + 22}Q50 ${at(1) + 14} 90 ${at(2) + 26}T160 ${at(3) + 18}V90H0z"/></svg>`,
      )
    })
  },
}

export default defineConfig({
  plugins: [svelte(), scenery],
  clearScreen: false,
  css: { postcss: { plugins: [layer] } },
  server: { port: 5317, strictPort: true, watch: { ignored: ['**/src-tauri/**'] } },
  build: { target: 'chrome120', chunkSizeWarningLimit: 1500 },
  // This package leaves out file extensions, which Node does not accept.
  test: { include: ['src/**/*.test.ts'], server: { deps: { inline: ['@material/material-color-utilities'] } } },
})
