<script lang="ts">
  import { tick } from 'svelte'
  import { call } from '../lib/api.ts'
  import { attempt, hooks } from '../lib/host.svelte.ts'
  import { transforms } from '../lib/scripts.svelte.ts'
  import { isCode, TRANSFORMS } from '../lib/text.ts'
  import type { Clip } from '../lib/types.ts'

  let { clip }: { clip: Clip } = $props()

  let text = $state('')
  let failed = $state('')
  let area: HTMLTextAreaElement

  $effect(() => {
    void call<string>('clip_text', { id: clip.id }).then(async (t) => {
      text = t
      await tick()
      area.focus()
      area.setSelectionRange(0, 0)
    })
  })

  async function transform(name: string, fn: (t: string) => string | Promise<string>) {
    const [from, to] = [area.selectionStart, area.selectionEnd]
    const part = from !== to
    try {
      const out = await fn(part ? text.slice(from, to) : text)
      text = part ? text.slice(0, from) + out + text.slice(to) : out
      failed = ''
      await tick()
      area.focus()
      if (part) area.setSelectionRange(from, from + out.length)
    } catch {
      failed = `${name} does not work on this text`
    }
  }

  const paste = () => attempt(() => call('copy_text', { text, paste: true })).then((ok) => ok && hooks.close())
  const save = () => attempt(() => call('clip_update', { id: clip.id, text })).then((ok) => ok && hooks.back())

  function key(e: KeyboardEvent) {
    if (!e.ctrlKey || !['Enter', 's', 'S'].includes(e.key)) return
    e.preventDefault()
    void (e.key === 'Enter' ? paste() : save())
  }
</script>

<div class="editor">
  <textarea bind:this={area} bind:value={text} onkeydown={key} spellcheck="false" aria-label="Clip text" class={{ code: isCode(text) }}></textarea>
  <div class="changes">
    {#each [...transforms, ...TRANSFORMS] as [name, fn] (name)}
      <button tabindex="-1" onclick={() => transform(name, fn)}>{name}</button>
    {/each}
  </div>
  <div class="end">
    <span>{failed || 'Select part of the text to change only that part'}</span>
    <button onclick={save}>Save <kbd>Ctrl+S</kbd></button>
    <button class="go" onclick={paste}>Paste <kbd>Ctrl+Enter</kbd></button>
  </div>
</div>

<style>
  .editor {
    display: grid;
    grid-template: 1fr auto / 1fr 168px;
    height: 100%;
  }
  textarea {
    resize: none;
    border: 0;
    outline: 0;
    background: none;
    padding: 12px 16px;
    font-size: 14px;
    line-height: 1.55;
  }
  .code {
    font: 13px/1.55 var(--mono);
  }
  .changes {
    overflow-y: auto;
    padding: 6px;
    border-left: 1px solid var(--line);
  }
  .changes button {
    display: block;
    width: 100%;
    padding: 6px 10px;
    font-size: 13px;
  }
  .changes button:hover {
    background: var(--lift);
  }
  .end {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 8px 8px 16px;
    border-top: 1px solid var(--line);
    font-size: 13px;
    color: var(--dim);
  }
  span {
    flex: 1;
  }
  .end button {
    height: 30px;
    padding: 0 12px;
    background: var(--lift);
    color: var(--text);
  }
  .end .go {
    background: var(--accent);
    color: var(--on-accent);
  }
  .go kbd {
    color: inherit;
    opacity: 0.7;
  }
</style>
