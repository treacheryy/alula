<script module lang="ts">
  import symbols from './symbols.json'

  /** Or one added with alula.symbol(). */
  export type SymbolName = keyof typeof symbols | (string & {})
</script>

<script lang="ts">
  import { cfg, registry } from '../lib/settings.svelte.ts'

  let { name, size = 20 }: { name: SymbolName; size?: number } = $props()

  const built = $derived(symbols[name as keyof typeof symbols] ?? symbols.extension)
</script>

<svg class="symbol" viewBox="0 -960 960 960" width={size} height={size} aria-hidden="true"><path d={registry.symbols[name] ?? built[cfg.now.look.icons === 'rounded' ? 1 : 0]} /></svg>

<style>
  svg {
    display: block;
    flex: none;
    fill: currentColor;
  }
</style>
