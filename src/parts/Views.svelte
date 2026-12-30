<script lang="ts">
  import { session } from '../lib/session.svelte.ts'
  import { cfg } from '../lib/settings.svelte.ts'
</script>

<div class="views">
  {#if session.source.id !== 'search'}<span>{session.source.name}</span>{/if}
  {#each cfg.now.views.filter((v) => session.sources[v]) as id (id)}
    <button tabindex="-1" onclick={() => session.go(id)}><b>{cfg.now.prefixes[id]}</b>{session.sources[id].name}</button>
  {/each}
</div>
