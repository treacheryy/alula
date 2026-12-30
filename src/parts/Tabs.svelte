<script lang="ts">
  import { session } from '../lib/session.svelte.ts'
</script>

{#if session.tabs.length}
  <div class="tabs" role="tablist" aria-label={session.source.name}>
    {#each session.tabs as t (t.id)}
      <button role="tab" tabindex="-1" aria-selected={session.shownTab === t.id} class={{ on: session.shownTab === t.id }} onclick={() => (session.tab = t.id)}>{t.name}</button>
    {/each}
    {#if session.source.note && session.items.length}<span class="note">{session.source.note}</span>{/if}
    {#if session.source.swatches}
      <span class="swatches">
        {#each session.source.swatches as s (s.name)}
          <button tabindex="-1" title={s.name} aria-label={s.name} aria-pressed={s.on} class={{ on: s.on }} onclick={s.run}><i style:background={s.colour}></i></button>
        {/each}
      </span>
    {/if}
  </div>
{/if}
