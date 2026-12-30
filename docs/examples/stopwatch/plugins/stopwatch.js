alula.command({
  title: 'Stopwatch',
  icon: 'symbol:timer',
  run: () => ({
    title: 'Stopwatch',
    mount(el) {
      const from = performance.now()
      el.style.cssText = 'display: grid; place-items: center; font-size: 72px; height: 220px'
      const timer = setInterval(() => (el.textContent = ((performance.now() - from) / 1000).toFixed(1)), 100)
      return () => clearInterval(timer)
    },
  }),
})
