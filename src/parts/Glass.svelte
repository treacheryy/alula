<script lang="ts">
  import { innerWidth } from 'svelte/reactivity/window'
  import { host } from '../lib/host.svelte.ts'
  import { cfg } from '../lib/settings.svelte.ts'

  let top = $state(0)
  const scale = $derived(cfg.now.look.scale)
  const g = $derived(host.glass)
  const find = (el: HTMLElement) => {
    void g
    top = el.parentElement!.getBoundingClientRect().top
  }
</script>

<!-- The panel is centred, so a window-wide layer lines up at any panel width. -->
{#if g && cfg.now.look.glass}
  <div class="glass" {@attach find}>
    <i style:background-image="url({g.url})" style:background-size="{g.width / scale}px {g.height / scale}px" style:background-position="{-g.x / scale}px {40 - (g.y + top) / scale}px" style:width="{innerWidth.current! / scale}px"></i>
  </div>
{/if}

<style>
  .glass {
    position: absolute;
    z-index: -1;
    inset: 0;
    overflow: hidden;
    border-radius: inherit;
    pointer-events: none;
  }
  i {
    position: absolute;
    inset: -40px auto -40px 50%;
    translate: -50%;
    filter: blur(16px) saturate(1.7);
  }
  .glass::after {
    content: '';
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--bg) var(--solid), transparent);
  }
</style>
