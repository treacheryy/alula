alula.part('clock', (el) => {
  const show = () => (el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
  show()
  const timer = setInterval(show, 1000)
  return () => clearInterval(timer)
})
