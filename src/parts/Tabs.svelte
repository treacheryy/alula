<script lang="ts">
  import { session } from '../lib/session.svelte.ts'

  const head = (el: HTMLElement) => {
    void session.stamp
    return session.source.head!(el, session.text)
  }
</script>

{#if session.tabs.length}
  <div class="tabs" role="tablist" aria-label={session.source.name}>
    {#each session.tabs as t (t.id)}
      <button role="tab" tabindex="-1" aria-selected={session.shownTab === t.id} class={{ on: session.shownTab === t.id }} onclick={() => (session.tab = t.id)}>{t.name}</button>
    {/each}
    {#if session.note && session.items.length}<span class="note">{session.note}</span>{/if}
    {#if session.source.head}{#key session.source.id}<div class="head" {@attach head}></div>{/key}{/if}
  </div>
{/if}
