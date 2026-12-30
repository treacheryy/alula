import type { Style } from '../../lib/types.ts'
import css from './style.css?inline'

/** Material 3 Expressive, modelled on end-4's launcher. */
export default {
  css,
  config: {
    look: { theme: 'wallpaper', font: 'Google Sans Flex Variable', placeholder: 'Search, calculate or run', icons: 'rounded', ripple: true, place: 'top', sizes: { row: 47, gap: 2, label: 0, image: 150, icon: 35, max: 580 } },
    layout: {
      window: ['panel', 'overview', 'toast'],
      panel: ['glass', 'bar', 'results'],
      bar: ['shape', 'input', 'buttons'],
      row: ['icon', 'text', 'verb', 'tools'],
      text: ['kind', 'title'],
      cell: ['icon'],
      'panel:wallpapers': ['glass', 'bar', 'tabs', 'results', 'foot'],
      'cell:wallpapers': ['thumb'],
      foot: ['name', 'actions'],
    },
    shapes: {
      search: 'cookie7',
      actions: 'pill',
      apps: 'clover4',
      clipboard: 'gem',
      emoji: 'sunny',
      wallpapers: 'flower',
      calc: 'puffyDiamond',
      shell: 'pixelCircle',
      web: 'softBurst',
      files: 'cookie4',
      windows: 'square',
      snippets: 'ghostish',
    },
    home: ['windows'],
    grids: ['wallpapers'],
    views: ['clipboard', 'emoji', 'wallpapers'],
    motion: { feel: 'Expressive' },
  },
} satisfies Style
