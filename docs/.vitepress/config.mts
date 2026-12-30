import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitepress'

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
const repo = 'https://github.com/treacheryy/alula'

export default defineConfig({
  title: 'Alula',
  description: 'A launcher for Windows, set up in code',
  base: '/alula/',
  cleanUrls: true,
  head: [
    ['link', { rel: 'icon', href: '/alula/logo.svg' }],
    ['meta', { property: 'og:image', content: 'https://treacheryy.github.io/alula/launcher.jpg' }],
  ],
  markdown: { theme: { light: 'min-light', dark: 'min-dark' } },
  vite: { define: { __VERSION__: JSON.stringify(version) } },
  themeConfig: {
    logo: '/logo.svg',
    search: { provider: 'local' },
    outline: [2, 3],
    nav: [
      { text: 'Docs', link: '/install', activeMatch: '^/(?!api|$)' },
      { text: 'API', link: '/api' },
      { text: 'Download', link: `${repo}/releases/latest` },
    ],
    socialLinks: [{ icon: 'github', link: repo }],
    editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Edit this page' },
    sidebar: [
      {
        text: 'Start',
        items: [
          { text: 'Install', link: '/install' },
          { text: 'Using it', link: '/usage' },
          { text: 'The config folder', link: '/config' },
        ],
      },
      {
        text: 'Configure',
        items: [
          { text: 'Options', link: '/options' },
          { text: 'Shortcuts and keys', link: '/shortcuts' },
          { text: 'Look', link: '/look' },
          { text: 'Layout', link: '/layout' },
          { text: 'Motion', link: '/motion' },
        ],
      },
      {
        text: 'Plugins',
        items: [
          { text: 'Commands', link: '/commands' },
          { text: 'Sources', link: '/sources' },
          { text: 'Changing results', link: '/results' },
          { text: 'Clipboard history', link: '/clipboard' },
          { text: 'Emoji picker', link: '/emoji' },
          { text: 'Picture grid', link: '/pictures' },
        ],
      },
      {
        text: 'Reference',
        items: [
          { text: 'API', link: '/api' },
          { text: 'Sharing your setup', link: '/dotfiles' },
          { text: 'Updates', link: '/updates' },
          { text: 'Building Alula', link: '/building' },
        ],
      },
    ],
  },
})
