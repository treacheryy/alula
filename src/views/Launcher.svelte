<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { call, listen, res } from '../lib/api.ts'
  import { loadApps, loadWindows } from '../lib/catalog.svelte.ts'
  import { attempt, hooks, host, report } from '../lib/host.svelte.ts'
  import { bind, trigger } from '../lib/hotkeys.ts'
  import { play } from '../lib/motion.ts'
  import { fire, running, startScripts } from '../lib/scripts.svelte.ts'
  import { session } from '../lib/session.svelte.ts'
  import { cfg, paint } from '../lib/settings.svelte.ts'
  import Group from '../parts/Group.svelte'
  import { MODULES } from '../sources/index.ts'
  import { ripple } from '../ui/ripple.ts'

  type Opened = { view: string; glass: boolean; x: number; y: number; width: number; height: number }

  /** Room for shadows and overshoot. */
  const PAD = 64

  let el: HTMLElement
  let openedAt = 0
  let last: Opened

  const look = $derived(cfg.now.look)

  type Grid = NonNullable<typeof session.wide>
  const across = (g: Grid) => g.width ?? look.width
  const down = (g: Grid) => (g.rows * across(g)) / g.columns / (g.ratio ?? 1)

  paint()
  session.start()

  // Fixed size while open, results grow inside it.
  $effect(() => {
    const { sizes, width, scale } = look
    const overview = cfg.now.layout.window?.includes('overview') ? 5 * (sizes.window + 5) + 15 : 0
    const grids = cfg.now.grids.flatMap((id) => session.sources[id]?.grid ?? [])
    void call('resize', {
      width: Math.max(width, overview, ...grids.map(across)) * scale + PAD * 2,
      height: (Math.max(sizes.max, ...grids.map(down)) + 170) * scale + PAD * 2,
    })
  })

  $effect(() => {
    if (running.ready) void call('apply', { value: cfg.now })
  })

  $effect(() => {
    if (running.ready) bind(session.sources)
  })

  const started = new Set<string>()
  $effect(() => {
    for (const id of cfg.now.modules) if (!started.has(id)) void (started.add(id), MODULES[id]?.start?.())
  })

  $effect(() => {
    if (host.open) fire('query', host.query)
  })

  $effect(() => {
    if (host.open && session.current) fire('select', session.current)
  })

  $effect(() => {
    void session.level
    if (untrack(() => host.open)) focus()
  })

  const focus = () => el.querySelector<HTMLElement>('.input')?.focus()

  const act = (name: 'open' | 'close') => [...el.children].map((part) => play(part, cfg.now.motion, name))

  async function open(o: Opened) {
    last = o
    host.shots++
    const px = 1 / devicePixelRatio
    host.glass = o.glass ? { url: res('backdrop', host.shots), x: o.x * px, y: o.y * px, width: o.width * px, height: o.height * px } : null
    host.query = ''
    session.go(o.view)
    session.first = host.query
    host.open = true
    openedAt = performance.now()
    const windows = loadWindows().catch(() => {})
    if (cfg.now.home.includes('windows')) await windows
    if (host.glass) {
      const shot = new Image()
      shot.src = host.glass.url
      await Promise.race([shot.decode().catch(() => {}), new Promise((r) => setTimeout(r, 80))])
    }
    await tick()
    // Flush layout before transitions are allowed again.
    void el.offsetHeight
    el.classList.add('open')
    act('open')
    focus()
    fire('open', o.view)
  }

  async function close() {
    if (!host.open) return
    host.open = false
    host.hold = false
    host.ask?.answer(null)
    fire('close')
    await Promise.all(act('close').map((a) => a?.finished.catch(() => {})))
    // Reopened during the closing animation.
    if (host.open) return
    el.classList.remove('open')
    await call('hide')
    if (!host.open) host.query = ''
  }

  hooks.close = () => void close()

  onMount(() => {
    const stop = [
      listen<Opened>('open', open),
      // Pressed again while still closing, so reopen.
      listen<string>('summon', (view) => (!host.open ? open({ ...last, view }) : view === 'search' || view === session.source.id ? close() : session.go(view))),
      listen<string>('hotkey', (keys) => {
        const action = cfg.now.hotkeys[keys]
        if (typeof action === 'function') void attempt(action)
        else if (action) trigger(action).catch((e) => report(e, keys))
      }),
      listen('blur', () => {
        if (cfg.now.general.hideOnBlur && !host.hold && performance.now() - openedAt > 200) void close()
      }),
      listen<{ x: number; y: number }>('tauri://move', (at) => {
        if (host.glass && host.open) host.glass = { ...host.glass, x: at.x / devicePixelRatio, y: at.y / devicePixelRatio }
      }),
    ]
    void loadApps()
    void startScripts()
    return () => stop.forEach((s) => void s.then((off) => off()))
  })

  const FIELDS = 'input, textarea, select, [contenteditable]'

  function key(e: KeyboardEvent) {
    if (e.isComposing || e.defaultPrevented) return
    // Editors and fields from scripts keep their keys.
    if ((e.target as Element).matches(FIELDS) && !(e.target as Element).matches('.input') && e.key !== 'Escape') return
    if (session.key(e)) e.preventDefault()
  }
</script>

<svelte:window onkeydown={key} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<main
  class="alula"
  style:padding="{PAD}px"
  onpointerdown={(e) => (e.target === e.currentTarget || e.target === el ? close() : look.ripple && ripple(e))}
  onmousedown={(e) => (e.target as Element).closest(`${FIELDS}, .page, .preview`) || e.preventDefault()}
>
  <div
    class="window"
    data-wide={session.wide && ''}
    data-place={look.place}
    data-source={session.source.id}
    bind:this={el}
    style:zoom={look.scale}
    style:--width="{session.wide ? across(session.wide) : look.width}px"
    style:--max="{session.wide ? down(session.wide) : look.sizes.max}px"
  >
    <Group name="window" />
  </div>
</main>

<style>
  main {
    height: 100%;
  }
  .window {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 100%;
    visibility: hidden;
  }
  .window:global(.open) {
    visibility: visible;
  }
  .window:not(:global(.open)) :global(*) {
    transition: none !important;
  }
  .window > :global(.panel) {
    position: relative;
    isolation: isolate;
    flex: none;
    max-width: 100%;
    /* hidden would still scroll when the field gets focus mid-animation */
    overflow: clip;
  }
  .window[data-wide] > :global(.panel) {
    max-width: min(100%, var(--width));
  }
  /* Empty: field in the middle. With results: fixed top, so it doesn't jump with the number of rows. */
  .window[data-place='center'] > :global(.panel) {
    top: max(0px, 50% - var(--max) / 2 - 24px);
    transition: top var(--time-view) var(--ease-view);
  }
  .window[data-place='center'] > :global(.panel:has(.results.empty)) {
    top: calc(50% - 24px);
  }
</style>
