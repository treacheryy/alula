<script lang="ts">
  import { session } from '../lib/session.svelte.ts'
  import Glyph from '../ui/Glyph.svelte'
</script>

<div class="buttons">
  {#each session.views as id (id)}
    {const on = $derived(session.source.id === id)}
    <button tabindex="-1" class={{ on }} title={session.sources[id].name} aria-label={session.sources[id].name} aria-pressed={on} onclick={() => session.go(id)}>
      <Glyph name={session.sources[id].symbol} size={22} />
    </button>
  {/each}
</div>
