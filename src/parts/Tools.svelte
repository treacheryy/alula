<script lang="ts">
  import { session } from '../lib/session.svelte.ts'
  import type { Item } from '../lib/types.ts'
  import Glyph from '../ui/Glyph.svelte'
  import { symbolFor } from '../ui/symbolFor.ts'

  let { item, on }: { item: Item; on: boolean } = $props()

  // Room for four, Tab scrolls to the rest.
  const from = $derived(Math.max(1, session.chip - 3))
</script>

{#if on}
  <span class="tools">
    {#each session.actions.slice(from, from + 4) as a, i (a.label)}
      <button
        tabindex="-1"
        title={a.key ? `${a.label} (${a.key})` : a.label}
        aria-label={a.label}
        class={{ on: session.chip === from + i }}
        onclick={(e) => {
          e.stopPropagation()
          void session.run(item, a)
        }}><Glyph name={symbolFor(a)} size={20} /></button
      >
    {/each}
  </span>
{/if}
