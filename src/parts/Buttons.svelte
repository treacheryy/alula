<script lang="ts">
  import { session } from '../lib/session.svelte.ts'
  import { cfg } from '../lib/settings.svelte.ts'
  import { outline } from '../ui/shapes.ts'
  import Glyph from '../ui/Glyph.svelte'

  let held = $state('')
</script>

<svelte:window onpointerup={() => (held = '')} />

<div class="buttons">
  {#each cfg.now.views.filter((v) => session.sources[v]) as id (id)}
    {const on = $derived(session.source.id === id)}
    <button tabindex="-1" class={{ on }} title={session.sources[id].name} aria-label={session.sources[id].name} aria-pressed={on} onpointerdown={() => (held = id)} onclick={() => session.go(id)}>
      <i class="outline" style:clip-path={outline(held === id ? 'square' : on ? 'softBurst' : 'circle')}></i>
      <Glyph name={session.sources[id].symbol} size={22} />
    </button>
  {/each}
</div>
