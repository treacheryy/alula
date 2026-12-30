import { mount, unmount } from 'svelte'
import Icon from './Icon.svelte'
import Text from './Text.svelte'

/** <alula-icon icon="file:C:\\a.txt" size="20"> and <alula-text>, for HTML written by scripts. */
const define = (name: string, draw: (el: HTMLElement) => object) =>
  customElements.define(
    name,
    class extends HTMLElement {
      #drawn?: object
      connectedCallback() {
        this.style.display = 'contents'
        this.#drawn = draw(this)
      }
      disconnectedCallback() {
        if (this.#drawn) void unmount(this.#drawn)
      }
    },
  )

define('alula-icon', (el) => mount(Icon, { target: el, props: { icon: el.getAttribute('icon') ?? undefined, size: Number(el.getAttribute('size') ?? 24) } }))
define('alula-text', (el) => {
  const text = el.textContent ?? ''
  el.textContent = ''
  return mount(Text, { target: el, props: { text } })
})
