<script lang="ts">
  import { res } from '../lib/api.ts'
  import { innerWidth } from 'svelte/reactivity/window'
  import { arrange } from '../lib/arrange.ts'
  import { host } from '../lib/host.svelte.ts'
  import { session } from '../lib/session.svelte.ts'
  import { cfg } from '../lib/settings.svelte.ts'
  import Icon from '../ui/Icon.svelte'
  import Glass from './Glass.svelte'

  const GAP = 5
  const w = $derived(cfg.now.look.sizes.window)
  const h = $derived(Math.round((w * 9) / 16))
  const fit = $derived(Math.floor(((innerWidth.current! - 128) / cfg.now.look.scale - 20 + GAP) / (w + GAP)))
  const columns = $derived(Math.max(1, Math.min(5, fit, session.items.length)))
  const cells = $derived(arrange(session.idle ? session.items : [], columns * (w + GAP) - GAP, { row: h, gap: GAP, label: 0, cell: w, image: 0, icon: 0, max: 0, window: w }, { w, h }))
  const at = $derived(cells.boxes[session.index])

  /** Outer corners match the card. */
  function corners(i: number) {
    const count = cells.boxes.length
    const lastRow = Math.floor((count - 1) / columns) * columns
    const r = (outer: boolean) => (outer ? 'var(--outer)' : 'var(--inner)')
    return [i === 0, i === Math.min(columns, count) - 1, i === count - 1, i === lastRow].map(r).join(' ')
  }

  $effect(() => {
    if (session.idle) session.boxes = cells.boxes
  })
</script>

{#if session.idle && cells.boxes.length}
  <div class="overview" role="listbox" aria-label="Open windows">
    <Glass />
    <div class="windows" style:width="{columns * (w + GAP) - GAP}px" style:height="{cells.height}px">
      {#each cells.boxes as b (b.item.id)}
        {const on = $derived(b.i === session.index)}
        <button
          class={['cell', { on }]}
          id={on ? 'selected' : undefined}
          role="option"
          tabindex="-1"
          aria-selected={on}
          title={b.item.title}
          style:translate="{b.x}px {b.y}px"
          style:width="{b.w}px"
          style:height="{b.h}px"
          style:border-radius={corners(b.i)}
          onpointermove={() => on || session.select(b.i)}
          onclick={() => session.run(b.item, b.item.actions[0])}
          onauxclick={(e) => e.button === 1 && session.run(b.item, b.item.actions[1])}
        >
          {#if b.item.id.startsWith('win:')}{#key host.shots}
            <img class="shot" src={`${res('window', b.item.id.slice(4))}?${host.shots}`} alt="" draggable="false" onload={(e) => e.currentTarget.classList.add('ready')} onerror={(e) => ((e.currentTarget as HTMLElement).hidden = true)} />
          {/key}{/if}
          <Icon icon={b.item.icon} size={Math.round(h * 0.35)} />
        </button>
      {/each}
      {#if at}
        <i class="focus" style:translate="{at.x}px {at.y}px" style:width="{at.w}px" style:height="{at.h}px" style:border-radius={corners(at.i)}></i>
      {/if}
    </div>
  </div>
{/if}

<style>
  .windows {
    position: relative;
  }
  .cell,
  .focus {
    position: absolute;
    top: 0;
    left: 0;
  }
  .shot {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top;
  }
  .focus {
    pointer-events: none;
  }
</style>
