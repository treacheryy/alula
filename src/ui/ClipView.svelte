<script lang="ts">
  import { call, res } from '../lib/api.ts'
  import { copy } from '../lib/host.svelte.ts'
  import { colorForms, isCode, parseColor } from '../lib/text.ts'
  import type { Clip } from '../lib/types.ts'
  import Icon from './Icon.svelte'
  import Text from './Text.svelte'

  let { clip }: { clip: Clip } = $props()

  // Clips in the list are cut off at 4,000 characters.
  let full = $state('')
  $effect(() => {
    const { id } = clip
    full = ''
    if (clip.length > clip.text.length) void call<string>('clip_text', { id }).then((t) => id === clip.id && (full = t.slice(0, 40_000)))
  })
  const rgb = $derived(clip.kind === 'color' ? parseColor(clip.text) : null)
  const size = $derived(clip.kind === 'image' ? `${clip.width} by ${clip.height}` : clip.kind === 'files' ? '' : `${clip.length.toLocaleString()} ${clip.length === 1 ? 'character' : 'characters'}`)
</script>

<div class="body">
  {#if clip.kind === 'image'}
    <img src={res('clip', clip.id)} alt={clip.ocr.slice(0, 200) || 'Copied image'} draggable="false" />
    {#if clip.ocr}<p class="read">{clip.ocr}</p>{/if}
  {:else if rgb}
    <div class="colour" style:background={colorForms(rgb)[0].value}></div>
    {#each colorForms(rgb) as f}
      <button tabindex="-1" class="form" title="Copy" onclick={() => copy(f.value)}><span>{f.label}</span>{f.value}</button>
    {/each}
  {:else if clip.kind === 'files'}
    {#each clip.text.split('\n') as p}
      <div class="file"><Icon icon="file:{p}" size={20} /><span class="clip-text">{p.split('\\').pop()}</span></div>
    {/each}
  {:else}
    <p class={{ code: isCode(clip.text) }}><Text text={full || clip.text} /></p>
  {/if}
</div>
<div class="about">
  {#if clip.app_path}<Icon icon="file:{clip.app_path}" size={16} />{/if}
  {[clip.app, new Date(clip.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), size].filter(Boolean).join(', ')}
</div>

<style>
  .body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 12px 16px;
    font-size: 14px;
    user-select: text;
  }
  p {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .code {
    font: 12.5px/1.55 var(--mono);
  }
  img {
    display: block;
    max-width: 100%;
    max-height: 300px;
  }
  .read {
    margin-top: 10px;
    font-size: 13px;
    color: var(--dim);
  }
  .colour {
    height: 110px;
    margin-bottom: 10px;
  }
  .form,
  .file {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    height: 28px;
  }
  .form span {
    width: 52px;
    color: var(--dim);
  }
  .form:hover {
    background: var(--raise);
  }
  .about {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 8px 16px;
    font-size: 12px;
    color: var(--dim);
  }
</style>
