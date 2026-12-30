<script lang="ts">
  import { session } from '../lib/session.svelte.ts'
  import { cfg } from '../lib/settings.svelte.ts'
  import type { Item } from '../lib/types.ts'
  import Icon from '../ui/Icon.svelte'

  let { item }: { item: Item } = $props()

  const box = $derived(session.grid ? cfg.now.look.sizes.cell * 0.6 : cfg.now.look.sizes.icon)
  // App icons come with padding, symbols fill their box.
  const size = $derived(item.icon?.startsWith('symbol:') && box > 28 ? box * 0.8 : box)
</script>

<span class="icon" style:--icon="{box}px"><Icon icon={item.icon} {size} /></span>

<style>
  .icon {
    display: grid;
    place-items: center;
    flex: none;
    min-width: var(--icon);
  }
</style>
