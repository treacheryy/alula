<script lang="ts">
  import { artUrl } from '../lib/emoji.ts'
  import { cfg } from '../lib/settings.svelte.ts'

  let { char, size }: { char: string; size?: number } = $props()
  let missing = $state(false)
  $effect(() => {
    void char
    missing = false
  })
</script>

{#if missing || cfg.now.look.emoji === 'system'}
  <span class="native" style:font-size={size && `${size * 0.82}px`} style:width={size && `${size}px`}>{char}</span>
{:else}
  <img class="tw" src={artUrl(char)} alt={char} draggable="false" style:width={size && `${size}px`} style:height={size && `${size}px`} onerror={() => (missing = true)} />
{/if}

<style>
  .native {
    display: inline-block;
    text-align: center;
    line-height: 1.2;
    font-family: 'Segoe UI Emoji', sans-serif;
  }
</style>
