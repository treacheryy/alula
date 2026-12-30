<script lang="ts">
  import { session } from '../lib/session.svelte.ts'
  import type { Item } from '../lib/types.ts'

  let { item, on }: { item: Item; on: boolean } = $props()

  const action = $derived(on ? session.actions[session.chip] : item.actions[0])
</script>

<span class="verb">{(on && session.armed && action?.confirm) || action?.label}</span>
