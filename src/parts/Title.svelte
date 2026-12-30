<script lang="ts">
  import type { Item } from '../lib/types.ts'
  import Text from '../ui/Text.svelte'

  let { item }: { item: Item } = $props()
</script>

<span class={['title', 'clip-text', { big: item.big }]}><Text text={item.title} hits={item.hits} /></span>
