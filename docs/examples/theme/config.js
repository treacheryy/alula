// The colours of a sea chart.
alula.theme('chart', {
  scheme: 'light',
  bg: '#d5e8f2',
  text: '#15243a',
  accent: '#a30f55',
})
alula.theme('night chart', {
  scheme: 'dark',
  bg: '#0d1b2a',
  text: '#d5e8f2',
  accent: '#f0a6c4',
})

/** @type {Alula.Config} */
export default {
  look: {
    theme: ['chart', 'night chart'],
    sizes: { row: 34, icon: 18 },
  },
}
