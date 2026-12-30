<script lang="ts">
  import type { Item } from '../lib/types.ts'
  import { imageOf } from '../ui/images.ts'

  let { item }: { item: Item } = $props()

  const src = $derived(imageOf(item.icon ?? ''))
</script>

<span class="thumb" style:background={item.tint}>{#if src}<img {src} alt="" draggable="false" decoding="async" />{/if}</span>

<style>
  .thumb {
    display: block;
    overflow: hidden;
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
