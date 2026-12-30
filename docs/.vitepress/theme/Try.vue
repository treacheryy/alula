<script setup>
import { withBase } from 'vitepress'
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { paint } from './paint.js'

const props = defineProps({
  /** Folder in docs/examples. */
  name: { type: String, required: true },
  /** Typed into the launcher when it starts. */
  type: { type: String, default: '' },
  wide: Boolean,
})

const all = import.meta.glob('../../examples/**/*.{js,css}', { query: '?raw', import: 'default', eager: true })
const folder = `../../examples/${props.name}/`
const order = (name) => ['config.js', 'style.css'].indexOf(name) + 1 || 3
const original = Object.entries(all)
  .filter(([path]) => path.startsWith(folder))
  .map(([path, source]) => ({ name: path.slice(folder.length), source: source.trimEnd() }))
  .sort((a, b) => order(a.name) - order(b.name))

const files = ref(original.map((f) => ({ ...f })))
const at = ref(0)
const file = computed(() => files.value[at.value])
const changed = computed(() => files.value.some((f, i) => f.source !== original[i].source))

const frame = ref()
/** Inert until clicked, so its lists don't catch the wheel while the page scrolls. */
const live = ref(false)

const send = (more = {}) => frame.value?.contentWindow.postMessage({ code: files.value.map((f) => ({ ...f })), ...more }, location.origin)

let wait
function edit(source) {
  file.value.source = source
  clearTimeout(wait)
  wait = setTimeout(send, 350)
}

function reset() {
  files.value = original.map((f) => ({ ...f }))
  send({ type: props.type })
}

async function enter() {
  if (live.value) return
  live.value = true
  await nextTick()
  frame.value.contentWindow.focus()
  frame.value.contentDocument.querySelector('.input')?.focus()
}

const ready = (e) => e.data === 'ready' && e.source === frame.value?.contentWindow && send({ type: props.type })
onMounted(() => addEventListener('message', ready))
onUnmounted(() => removeEventListener('message', ready))
</script>

<template>
  <figure class="try" :class="{ wide }">
    <div class="files" @focusin="live = false">
      <div class="names">
        <button v-for="(f, i) in files" :key="f.name" :aria-pressed="i === at" @click="at = i">{{ f.name }}</button>
        <button v-if="changed" class="reset" @click="reset">Reset</button>
      </div>
      <div class="editor">
        <div class="sheet">
          <pre aria-hidden="true"><code v-html="paint(file.source) + '\n'" /></pre>
          <textarea :value="file.source" :aria-label="file.name" spellcheck="false" autocapitalize="off" wrap="off" @input="edit($event.target.value)" />
        </div>
      </div>
    </div>
    <div class="desk" @click="enter">
      <iframe ref="frame" :src="withBase('/try/index.html')" :inert="!live" loading="lazy" title="Alula running in the browser" />
      <button class="enter">Type in the launcher</button>
    </div>
  </figure>
</template>
