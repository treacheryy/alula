<script lang="ts">
  import type { Item } from '../lib/types.ts'

  let { item }: { item: Item } = $props()
</script>

{#if item.kind}<span class="kind clip-text">{item.kind}</span>{/if}
