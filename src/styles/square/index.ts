import type { Style } from '../../lib/types.ts'
import css from './style.css?inline'

export default {
  css,
  config: {
    layout: {
      window: ['panel'],
      panel: ['glass', 'bar', 'tabs', 'content', 'foot', 'toast'],
      bar: ['input', 'views'],
      content: ['results', 'preview'],
      foot: ['name', 'actions'],
      row: ['icon', 'title', 'subtitle', 'kind'],
      cell: ['icon'],
      'cell:wallpapers': ['thumb'],
    },
    motion: { feel: 'Plain' },
  },
} satisfies Style
