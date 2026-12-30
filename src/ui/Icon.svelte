<script lang="ts">
  import { isEmoji } from '../lib/emoji.ts'
  import Art from './Art.svelte'
  import Glyph, { type SymbolName } from './Glyph.svelte'
  import { imageOf } from './images.ts'

  let { icon = 'symbol:extension', size = 24 }: { icon?: string; size?: number } = $props()

  const at = $derived(icon.indexOf(':'))
  const kind = $derived(icon.slice(0, at))
  const rest = $derived(icon.slice(at + 1))
  const src = $derived(imageOf(icon))
  const zone = $derived(kind === 'zone' ? rest.split(',').map(Number) : null)
  let failed = $state('')
</script>

{#if kind === 'symbol'}
  <Glyph name={rest as SymbolName} {size} />
{:else if zone}
  <span class="screen" style:width="{size}px" style:height="{size * 0.72}px">
    <i style:left="{zone[0] * 100}%" style:top="{zone[1] * 100}%" style:width="{zone[2] * 100}%" style:height="{zone[3] * 100}%"></i>
  </span>
{:else if icon.startsWith('#') && icon.length > 3}
  <span class="swatch" style:width="{size}px" style:height="{size}px" style:background={icon}></span>
{:else if src && failed !== src}
  <img class={kind} {src} alt="" width={size} height={size} draggable="false" onerror={() => (failed = src)} />
{:else if src}
  <Glyph name={kind === 'app' || kind === 'file' ? 'draft' : 'image'} {size} />
{:else if isEmoji(icon)}
  <Art char={icon} size={size * 0.9} />
{:else}
  <span class="char">{icon}</span>
{/if}

<style>
  img,
  .swatch,
  .screen {
    display: block;
    flex: none;
    object-fit: contain;
  }
  .clip,
  .picture {
    object-fit: cover;
    object-position: left top;
  }
  .swatch {
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .screen {
    position: relative;
    overflow: hidden;
    box-shadow: inset 0 0 0 1.5px currentColor;
  }
  i {
    position: absolute;
    background: currentColor;
  }
  .char {
    white-space: nowrap;
    font-size: 18px;
  }
</style>
