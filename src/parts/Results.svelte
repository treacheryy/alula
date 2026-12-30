<script lang="ts">
  import { untrack } from 'svelte'
  import { arrange, type Arranged, type Box } from '../lib/arrange.ts'
  import { clamp } from '../lib/curve.ts'
  import { host } from '../lib/host.svelte.ts'
  import { approach, halt, place, play, slide } from '../lib/motion.ts'
  import { session } from '../lib/session.svelte.ts'
  import { cfg } from '../lib/settings.svelte.ts'
  import type { Page } from '../lib/types.ts'
  import Group from './Group.svelte'

  let box = $state<HTMLElement>()
  let track = $state<HTMLElement>()
  let width = $state(0)
  let view = $state(0)
  let scroll = $state(0)
  let changed = 0

  const sizes = $derived(cfg.now.look.sizes)
  /** The overview already shows the windows while nothing is typed. */
  const active = $derived(!(session.idle && cfg.now.layout.window?.includes('overview')))
  const items = $derived.by(() => {
    changed = performance.now()
    return active ? session.items : []
  })
  const cell = $derived.by(() => {
    if (!session.grid) return
    if (!session.wide) return { w: sizes.cell, h: sizes.cell }
    const w = (width + sizes.gap) / session.wide.columns - sizes.gap
    return { w, h: Math.round(w / (session.wide.ratio ?? 1)) }
  })
  const max = $derived(session.wide && cell ? session.wide.rows * (cell.h + sizes.gap) - sizes.gap : sizes.max)
  const found = $derived(arrange(items, width, sizes, cell))
  const page = $derived(session.level?.page)
  const none = $derived(active && !session.waiting && !page && !found.boxes.length && (!!session.text || session.source.id !== 'search'))
  let before = 0
  const height = $derived(session.waiting && !page ? before : (before = page ? sizes.max : none ? 72 : Math.min(max, found.height)))

  // Keep drawing the old list while the panel collapses.
  let last: Arranged = { boxes: [], labels: [], height: 0 }
  const drawn = $derived(found.boxes.length || none || page ? (last = found) : last)
  const near = <T extends { y: number }>(list: T[]) => list.filter((b) => b.y > scroll - 400 && b.y < scroll + Math.max(view, height) + 300)

  $effect(() => {
    if (active) session.boxes = found.boxes
  })

  $effect(() => {
    void [session.source, session.level, session.tab]
    if (box) {
      box.scrollTop = 0
      play(box, cfg.now.motion, 'view')
    }
  })

  let seen: Box[] = []
  let byMouse = false
  $effect(() => {
    const at = found.boxes[session.index]
    const same = seen === found.boxes
    seen = found.boxes
    // A row cut off at the edge must not jump away from the mouse.
    if (byMouse) return void (byMouse = false)
    if (!at || !box) return
    const before = box.scrollTop
    const top = at.y === found.boxes[0].y ? 0 : at.y - (found.labels.some((l) => l.y === at.y - sizes.label) ? sizes.label : 0)
    if (top < before) box.scrollTop = top
    else if (at.y + at.h > before + height) box.scrollTop = at.y + at.h - height
    const by = box.scrollTop - before
    // 300 is as far as rows are drawn beyond the edge.
    if (by && same && track) approach(track, { x: 0, y: 0, w: 0, h: 0 }, { x: 0, y: clamp(by, -300, 300), w: 0, h: 0 }, untrack(() => cfg.now.motion))
  })

  let fresh = true
  let shown = ''
  let since = 0
  $effect.pre(() => {
    const now = found.boxes.length ? session.source.id + session.levels.length : ''
    if (shown !== now) since = performance.now()
    // Late sources within 60 ms still count as the same list.
    fresh = performance.now() - since < 60
    shown = now
    // Speed up rows that are still flying in.
    if (!fresh) for (const row of box?.querySelectorAll('.row, .cell, .mark') ?? []) for (const a of row.getAnimations()) if (a.id === 'alula') a.updatePlaybackRate(3)
  })

  /** Same pace as rows that only change places. */
  const typing = $derived.by(() => {
    const { motion } = cfg.now
    const { list, view } = motion.moments
    return { ...motion, moments: { ...motion.moments, list: { ...list, curve: view.curve, duration: Math.min(list.duration, view.duration / 2), stagger: 0 } } }
  })

  /** Only for new results, not for rows scrolled into view. */
  const enter = (el: HTMLElement) =>
    untrack(() => {
      if (performance.now() - changed > 60 || !host.open) return
      // New list: start under the field. Typing: start under the row above.
      const top = fresh ? parseFloat(el.style.translate.split(' ')[1]) || 0 : 0
      el.style.setProperty('--y', `${top + el.offsetHeight}px`)
      play(el, fresh ? cfg.now.motion : typing, 'list', Math.max(0, Number(el.ariaPosInSet) - 1))
    })

  /** Rows overlap while they move, so they need a background until then. */
  let busy = $state(false)
  $effect(() => {
    void items
    const { list, view, speed } = untrack(() => ({ ...cfg.now.motion.moments, speed: cfg.now.motion.speed }))
    busy = true
    const end = setTimeout(() => (busy = false), Math.max(list.duration, view.duration) / (speed || 1))
    return () => clearTimeout(end)
  })

  let kept: Box | undefined
  const chosen = $derived(found.boxes.length ? (kept = found.boxes[session.index]) : drawn.boxes.length ? kept : undefined)
  const mark = (el: HTMLElement) => {
    let last: Box
    let list = 0
    $effect(() => {
      if (!chosen) return
      const to = chosen
      untrack(() => (list === since ? slide(el, last, to, cfg.now.motion, last.item.id === to.item.id) : (halt(el), place(el, to), enter(el))))
      last = to
      list = since
    })
  }

  /** With a preview open, the mouse crosses other rows on its way there. */
  const hovers = $derived(session.grid || !session.shows('preview'))

  const custom = (p: Page) => (el: HTMLElement) => {
    if (p.html) el.innerHTML = p.html
    const stop = p.mount?.(el)
    return () => stop?.()
  }
</script>

<div
  class={['results', { empty: !height, grid: session.grid }]}
  id="results"
  role="listbox"
  aria-label={session.source.name}
  style:height="{height}px"
  bind:this={box}
  bind:clientHeight={view}
  onscroll={() => (scroll = box!.scrollTop)}
>
  {#if page}
    {#key page}<div class="page" {@attach custom(page)}></div>{/key}
  {:else}
    <div class={['track', { busy }]} bind:this={track} bind:clientWidth={width} style:height="{drawn.height}px" inert={!active}>
      {#each near(drawn.labels) as l (l.text + l.y)}
        <div class="label" style:top="{l.y}px" style:height="{sizes.label}px">{l.text}</div>
      {/each}
      {#if chosen}
        <i class="mark" style:z-index={busy ? 2 * (drawn.boxes.length - chosen.i) - 1 : 0} {@attach mark}></i>
      {/if}
      {#each near(drawn.boxes) as b (b.item.id)}
        {const on = $derived(b.i === chosen?.i)}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <div
          class={[session.grid ? 'cell' : 'row', { on }]}
          id={on ? 'selected' : undefined}
          role="option"
          tabindex="-1"
          aria-selected={on}
          aria-posinset={b.i + 1}
          aria-setsize={drawn.boxes.length}
          aria-label={b.item.title}
          title={session.grid ? b.item.title : undefined}
          data-kind={b.item.kind}
          style:translate="{b.x}px {b.y}px"
          style:width="{b.w}px"
          style:height="{b.h}px"
          style:z-index={2 * (drawn.boxes.length - b.i)}
          {@attach enter}
          onpointermove={(e) => {
            if (!hovers || on || !(e.movementX || e.movementY)) return
            byMouse = true
            session.select(b.i)
          }}
          onclick={() => {
            session.select(b.i)
            void session.run(b.item, b.item.actions[0])
          }}
          oncontextmenu={() => session.select(b.i)}
        >
          <Group name={session.grid ? 'cell' : 'row'} item={b.item} {on} />
        </div>
      {/each}
    </div>
    {#if none}<p class="none">{session.note || (session.source.load && !session.text ? 'Nothing here yet' : 'No results')}</p>{/if}
  {/if}
</div>

<style>
  .results {
    position: relative;
    overflow: hidden auto;
    transition: height var(--time-view) var(--ease-view);
  }
  .track {
    position: relative;
  }
  .label,
  .mark,
  .row,
  .cell {
    position: absolute;
    top: 0;
    left: 0;
    outline: 0;
  }
  .busy > :is(.row, .cell):not(:global(.on)) {
    background: var(--sheet);
  }
  .label {
    right: 0;
  }
  .page {
    height: 100%;
    overflow: auto;
    user-select: text;
  }
  .none {
    margin: 0;
    padding: 25px 16px;
    color: var(--dim);
  }
</style>
