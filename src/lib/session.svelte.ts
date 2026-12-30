import { SOURCES } from '../sources/index.ts'
import { step, type Box } from './arrange.ts'
import { attempt, hooks, host, report, toast } from './host.svelte.ts'
import { trigger } from './hotkeys.ts'
import { play } from './motion.ts'
import { shown } from './present.ts'
import { match, remember } from './rank.ts'
import { filtered, fire, scriptSources, tidy } from './scripts.svelte.ts'
import { cfg } from './settings.svelte.ts'
import type { Action, Grid, Item, Outcome, Page, Source } from './types.ts'

/** `query` is put back when this closes. */
type Level = { title: string; query: string; items?: Item[]; page?: Page }

const NONE = { for: '', items: [] as Item[] }

/** Anything else in `keys` is a source or something trigger() can run. */
const COMMANDS = ['up', 'down', 'left', 'right', 'pageUp', 'pageDown', 'run', 'nextAction', 'previousAction', 'nextTab', 'previousTab', 'back', 'close']

const unique = (items: Item[]) => {
  const seen = new Set<string>()
  return items.filter((i) => !seen.has(i.id) && seen.add(i.id))
}

class Session {
  levels: Level[] = $state.raw([])
  late: typeof NONE = $state.raw(NONE)
  picked: string | null = $state(null)
  chip = $state(0)
  armed = $state(false)
  tab = $state('')
  /** Set by Results. */
  boxes: Box[] = $state.raw([])
  /** Query at open. Escape closes once we're back to it. */
  first = ''

  level = $derived(this.levels.at(-1))
  sources: Record<string, Source> = $derived.by(() => {
    const all = { ...SOURCES }
    for (const [id, own] of Object.entries(scriptSources.now)) all[id] = { ...(all[id] ?? { id, name: id, symbol: 'extension' }), ...own }
    return all
  })
  source = $derived.by(() => {
    const { prefixes } = cfg.now
    const id = host.ask ? undefined : Object.keys(prefixes).find((p) => prefixes[p] && this.sources[p] && host.query.startsWith(prefixes[p]))
    return this.sources[id ?? 'search']
  })
  /** Query without the prefix. */
  text = $derived(host.ask ? '' : host.query.slice(this.source.id === 'search' ? 0 : cfg.now.prefixes[this.source.id].length).trim())
  /** Counts alula.refresh() calls. What a source works out is worked out again. */
  stamp = $state(0)
  /** Empty if the layout has no tabs. */
  tabs = $derived.by(() => {
    void this.stamp
    const { tabs = [] } = this.source
    return this.level || !this.shows('tabs') ? [] : typeof tabs === 'function' ? tabs(this.text) : tabs
  })
  note = $derived.by(() => {
    void this.stamp
    const { note } = this.source
    return typeof note === 'function' ? note(this.text) : note
  })
  /** Sources with a button in the bar. */
  views = $derived([...new Set([...cfg.now.views, ...Object.keys(this.sources).filter((id) => this.sources[id].button)])].filter((id) => id in this.sources))

  /** The lit one. A tab can go away while it's picked. */
  shownTab = $derived(this.tabs.some((t) => t.id === this.tab) ? this.tab : '')

  items = $derived.by((): Item[] => {
    const { level, source, text, late } = this
    if (level?.page) return []
    if (level?.items) {
      if (!text) return unique(level.items)
      const score = (i: Item) => (match(text, i.title) ?? match(text, i.subtitle ?? ''))?.score ?? 0
      return unique(level.items).filter(score).sort((a, b) => score(b) - score(a))
    }
    const found = [...(late.for === source.id && (text || source.id !== 'search') ? late.items : []), ...(source.find?.(text, this.tab) ?? [])]
    return unique(filtered(unique(found).sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0)), text, source.id))
  })
  index = $derived(Math.max(0, this.items.findIndex((i) => i.id === this.picked)))
  current = $derived(this.items[this.index] as Item | undefined)
  actions = $derived(this.current?.actions ?? [])
  grid = $derived(!this.level?.page && (this.level?.items ?? this.items).length > 0 && !!this.source.grid)
  /** Size of a grid that sets its own. */
  wide: Grid | undefined = $derived(typeof this.source.grid === 'object' ? this.source.grid : undefined)
  /** Its first items aren't in yet. */
  waiting = $derived(!this.level && !!this.source.load && this.source.id !== 'search' && this.late.for !== this.source.id)
  idle = $derived(!this.level && !this.text && this.source.id === 'search' && !host.ask)

  #turn = 0

  /** What is in a layout group. `panel:files` takes the place of `panel` while files are open. */
  group(name: string): string[] | undefined {
    const { layout } = cfg.now
    return layout[`${name}:${this.source.id}`] ?? layout[name]
  }

  shows(part: string) {
    return Object.keys(cfg.now.layout).some((name) => this.group(name.split(':')[0])?.includes(part))
  }

  /** Old results stay until the new ones are in, otherwise the list flickers. */
  async load() {
    const { source, text, tab } = this
    const turn = ++this.#turn
    const items = this.level || !source.load ? [] : await source.load(text, tab).catch((e) => (report(e), []))
    if (turn === this.#turn) this.late = { for: source.id, items }
  }

  /** Sets up effects, so call it during component init. */
  start() {
    $effect(() => {
      void this.source
      this.tab = ''
    })
    $effect(() => {
      void [this.source, this.text, this.tab, this.level]
      this.picked = null
      this.chip = 0
      this.armed = false
      const wait = setTimeout(() => void this.load(), this.source.id === 'search' && this.text ? 40 : 0)
      return () => clearTimeout(wait)
    })
    $effect(() => {
      if (!host.open) this.levels = []
    })
    $effect(() => fire('source', this.source.id))
    hooks.present = (out, title) => this.present(out, title)
    hooks.back = () => this.back()
    hooks.go = (id) => this.go(id)
    hooks.refresh = (id) => {
      if (id && id !== this.source.id) return
      this.stamp++
      void this.load()
    }
    hooks.state = () => ({ source: this.source.id, item: this.current, sources: this.sources })
  }

  select(i: number) {
    if (!this.items.length) return
    this.picked = this.items[Math.min(this.items.length - 1, Math.max(0, i))].id
    this.chip = 0
    this.armed = false
  }

  async run(item: Item, action: Action) {
    if (action.confirm && !this.armed) {
      this.picked = item.id
      this.chip = Math.max(0, this.actions.findIndex((a) => a.label === action.label))
      this.armed = true
      return
    }
    this.armed = false
    const row = document.getElementById('selected')
    if (row) play(row, cfg.now.motion, 'press')
    const { index } = this
    let out: Outcome = undefined
    if (!(await attempt(async () => (out = await action.run())))) return
    if (!item.fleeting && action === item.actions[0]) remember(item.id, this.level ? '' : this.text)
    fire('run', item)
    const result: Outcome = out
    if (shown(result)) return void attempt(() => this.present(result, item.title))
    if (typeof result === 'string') toast(result)
    else if (!action.stay) return hooks.close()
    // The item may be gone, after deleting a clip for example.
    await this.load()
    if (!this.items.some((i) => i.id === item.id)) this.select(index)
  }

  present(raw: Exclude<Outcome, void | string>, title: string) {
    const out = tidy(raw, title)
    const { query } = host
    this.levels = [...this.levels, Array.isArray(out) ? { title, query, items: out } : { title: out.title ?? title, query, page: out }]
    host.query = ''
  }

  /** Closes the innermost level. False if there was none. */
  back(): boolean {
    if (host.ask) host.ask.answer(null)
    else if (this.armed) this.armed = false
    else if (this.level) {
      if (host.query) host.query = ''
      else {
        host.query = this.level.query
        this.levels = this.levels.slice(0, -1)
      }
    } else if (host.query && host.query !== this.first) host.query = host.query.startsWith(this.first) ? this.first : ''
    else return false
    return true
  }

  go(id: string) {
    if (!(id in this.sources)) return toast(`There is no source "${id}"`)
    const prefix = id === 'search' ? '' : cfg.now.prefixes[id]
    if (prefix === undefined) return toast(`The source "${id}" has no prefix`)
    this.levels = []
    host.query = this.source.id === id && id !== 'search' ? '' : prefix
  }

  #cycle(list: unknown[], at: number, by: number) {
    return list.length ? (at + by + list.length) % list.length : 0
  }

  /** False lets the key through to the field. */
  act(name: string, caret = { start: true, end: true }): boolean {
    const { boxes, index, source, tabs } = this
    if (name === 'back') return this.back() || (hooks.close(), true)
    if (name === 'close') return hooks.close(), true
    if (name in this.sources) return this.go(name), true
    if (!COMMANDS.includes(name)) return void attempt(() => trigger(name)), true
    if (name === 'nextTab' || name === 'previousTab') {
      if (!tabs.length) return false
      this.tab = tabs[this.#cycle(tabs, tabs.findIndex((t) => t.id === this.shownTab), name === 'nextTab' ? 1 : -1)].id
      return true
    }
    if (host.ask) return name === 'run' && (host.ask.answer(host.query), true)
    if (!this.current) return false
    if (name === 'run') {
      const action = this.actions[this.chip]
      if (action) void this.run(this.current, action)
    } else if (name === 'nextAction' || name === 'previousAction') {
      this.chip = this.#cycle(this.actions, this.chip, name === 'nextAction' ? 1 : -1)
      this.armed = false
    } else if (name === 'up' || name === 'down') this.select(step(boxes, index, name))
    else if (name === 'pageUp' || name === 'pageDown') {
      const page = this.wide ? this.wide.columns * this.wide.rows : 8
      this.select(index + (name === 'pageUp' ? -page : page))
    }
    else if (name === 'left' || name === 'right') {
      // Left and right belong to the text caret, except in a grid.
      const cells = boxes.length > 1 && boxes[0].y === boxes[1].y
      const typed = host.query.length > (cfg.now.prefixes[source.id] ?? '').length
      if (!cells || (typed && !(name === 'right' ? caret.end : caret.start))) return false
      this.select(step(boxes, index, name))
    } else return false
    return true
  }

  key(e: KeyboardEvent): boolean {
    const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super']
    const combo = [...mods, e.key.length === 1 ? e.key.toUpperCase() : e.key].filter(Boolean).join('+')
    const field = e.target as HTMLInputElement
    if (e.altKey && /^[1-9]$/.test(e.key) && this.items[Number(e.key) - 1]) {
      const item = this.items[Number(e.key) - 1]
      void this.run(item, item.actions[0])
      return true
    }
    if (e.key === 'Backspace' && !host.query && this.levels.length && !e.repeat) return this.back()
    const caret = { start: field.selectionEnd === 0, end: field.selectionStart === host.query.length }
    const at = host.ask ? -1 : this.actions.findIndex((a) => a.key === combo)
    const editing = (combo === 'Ctrl+C' && field.selectionStart !== field.selectionEnd) || (combo === 'Delete' && !caret.end)
    if (at >= 0 && !editing) {
      this.chip = at
      void this.run(this.current!, this.actions[at])
      return true
    }
    const command = cfg.now.keys[combo]
    if (typeof command === 'function') {
      void attempt(() => command({ item: this.current, query: host.query, source: this.source.id }))
      return true
    }
    return !!command && this.act(command, caret)
  }
}

export const session = new Session()
