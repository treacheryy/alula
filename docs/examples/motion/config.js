/** @type {Alula.Config} */
export default {
  motion: {
    moments: {
      open: {
        curve: 'spring(210, 15)',
        tracks: [
          { prop: 'y', away: -70 },
          { prop: 'rotate', away: -4 },
          { prop: 'opacity', away: 0, span: 0.2, curve: 'Linear' },
        ],
      },
      close: {
        duration: 160,
        curve: 'Ease in',
        tracks: [{ prop: 'y', away: 50 }, { prop: 'opacity', away: 0 }],
      },
      list: {
        duration: 200,
        stagger: 22,
        curve: 'Soft',
        tracks: [{ prop: 'x', away: -24 }, { prop: 'opacity', away: 0 }],
      },
    },
  },
}
