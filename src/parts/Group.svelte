<script lang="ts">
  import { scriptParts, type PartFn } from '../lib/scripts.svelte.ts'
  import { session } from '../lib/session.svelte.ts'
  import type { Item } from '../lib/types.ts'
  import Self from './Group.svelte'
  import { PARTS } from './index.ts'

  let { name, item, on = false }: { name: string; item?: Item; on?: boolean } = $props()

  const custom = (draw: PartFn) => (el: HTMLElement) => draw(el, item)
</script>

{#each session.group(name) ?? [] as id (id)}
  {const Part = $derived(PARTS[id])}
  {const own = $derived(scriptParts.now[id])}
  {#if own}
    <div class={id} {@attach custom(own)}></div>
  {:else if session.group(id)}
    <div class={id} data-tauri-drag-region={id === 'bar' ? '' : undefined}><Self name={id} {item} {on} /></div>
  {:else if Part}
    <Part {item} {on} />
  {/if}
{/each}
