/** The style's CSS draws it. */
export function ripple(e: PointerEvent) {
  const el = (e.target as Element).closest<HTMLElement>('.window button, .window .row')
  if (!el || e.button) return
  const box = el.getBoundingClientRect()
  const scale = box.width / el.offsetWidth || 1
  const [x, y] = [e.clientX - box.left, e.clientY - box.top]
  const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y))
  const drop = document.createElement('span')
  drop.className = 'ripple'
  // The gradient ends at half its radius, hence twice the reach.
  drop.style.cssText = `left:${x / scale}px;top:${y / scale}px;--size:${(reach * 4) / scale}px`
  el.prepend(drop)
  const release = () => {
    drop.classList.add('gone')
    setTimeout(() => drop.remove(), 2400)
    removeEventListener('pointerup', release)
    removeEventListener('pointercancel', release)
  }
  addEventListener('pointerup', release)
  addEventListener('pointercancel', release)
}
