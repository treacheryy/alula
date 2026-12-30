<script lang="ts">
  import type { Item } from '../lib/types.ts'
  import Text from '../ui/Text.svelte'

  let { item }: { item: Item } = $props()
</script>

{#if item.subtitle}<span class="subtitle clip-text"><Text text={item.subtitle} /></span>{/if}
