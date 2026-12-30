// Types for config.js and plugins. Alula rewrites this file when it starts.

declare namespace Alula {
  /** Everything is optional. What you leave out comes from the style, then from the defaults. */
  interface Config {
    /** The name of one added with alula.style(). 'square' is the one Alula comes with. */
    style?: string
    look?: {
      /** Colours, a theme name, or a pair of names for light and dark Windows. 'wallpaper' takes the colours of the desktop picture. */
      theme?: ThemeName | [ThemeName, ThemeName] | Partial<Theme>
      /** #rrggbb. Replaces the accent of the theme. */
      accent?: string
      /** How the colour roles, such as --primary, are built from the accent or the wallpaper. */
      palette?: 'auto' | 'tonal-spot' | 'neutral' | 'vibrant' | 'expressive' | 'fidelity' | 'content' | 'monochrome' | 'rainbow' | 'fruit-salad'
      /** Any installed font. */
      font?: string
      /** Whether emoji in text are drawn with Twemoji or the font of Windows. */
      emoji?: 'twemoji' | 'system'
      placeholder?: string
      /** 1 is normal size. */
      scale?: number
      /** Pixels. */
      width?: number
      /** Or [across, down], each from 0 to 1. [1, 0] is the top right corner. */
      place?: 'upper' | 'center' | 'top' | [number, number]
      /** The one with the cursor, with the window in front, the primary one, or a number from 1. */
      monitor?: 'cursor' | 'active' | 'primary' | number
      /** 0 is solid, 100 shows the most of the blurred screen behind. */
      glass?: number
      icons?: 'sharp' | 'rounded'
      sizes?: {
        row?: number
        gap?: number
        /** Height of a section name. 0 leaves them out. */
        label?: number
        /** Side of a cell in a grid. */
        cell?: number
        /** Side of the icon in a row. */
        icon?: number
        /** Results stop growing here and scroll. */
        max?: number
        /** Width of one window in the overview. */
        window?: number
      }
    }
    /**
     * Group name to what is inside it, in order. `window` is the root, `row` and `cell` are drawn once per result.
     * A name is a group if it has an entry here, and a part if not. 'panel:files' takes the place of 'panel' while files are open.
     */
    layout?: Record<string, (Part | (string & {}))[]>
    /** What the plain search covers. */
    search?: ('calc' | 'windows' | 'apps' | 'actions' | 'snippets' | 'links' | 'files' | 'web')[]
    /** What is listed before you type. */
    home?: ('timers' | 'pins' | 'recent' | 'windows')[]
    /** Sources that get a button next to the search field. Plugins can add theirs with `button`. */
    views?: Source[]
    /** Characters that send the rest of the text to one source. */
    prefixes?: Partial<Record<Source, string>>
    /**
     * Shortcuts that work in every program, also ones Windows uses itself such as 'Super+V'. 'Super' alone is a tap of the Win key.
     * They can go to a source ('files'), run a result by name ('lock', 'snap-left', 'Spotify'), press keys ('send:Ctrl+W'),
     * type text ('type:hello'), open something ('open:https://example.com'), run a command line ('run:ipconfig') or call a function.
     * 'none' blocks the shortcut and null gives it back to Windows.
     */
    hotkeys?: Record<string, Source | null | (() => unknown)>
    /**
     * Keys inside the launcher, by combination. null turns one off. Takes a command, a source, a result by name, 'open:', 'run:',
     * or a function that gets the selected item.
     */
    keys?: Record<string, Command | Source | null | ((at: { item?: Item; query: string; source: Source }) => unknown)>
    motion?: { speed?: number; respectSystem?: boolean; moments?: Partial<Record<MomentName, Moment>> }
    files?: {
      on?: boolean
      /** Folders to index. Empty means your user folder. */
      roots?: string[]
      /** Folder names to leave out. */
      skip?: string[]
    }
    /** Web searches and bookmarks. %s is what you typed after the key. */
    links?: { key: string; name: string; url: string }[]
    snippets?: { key: string; name: string; text: string }[]
    /** Short names, such as { 'Visual Studio Code': 'vs' }. Results go by title or id here and in the next two. */
    aliases?: Record<string, string>
    /** Listed first before you type. 'file:C:\\path' works too. */
    pins?: string[]
    /** Never listed. */
    hidden?: string[]
    /** The most to list of each kind. `results` is for the plain search. */
    limits?: { results?: number; recent?: number; windows?: number; files?: number }
    general?: {
      /** Start with Windows. On by default. */
      autostart?: boolean
      /** Install new versions while you are away from the PC. On by default. */
      update?: boolean
      hideOnBlur?: boolean
      /** How long messages stay, in milliseconds. */
      toast?: number
      shell?: 'powershell' | 'pwsh' | 'cmd'
      /** Program for "Edit config.js", by name or path. Empty tries VS Code, VSCodium and Cursor, then Notepad. */
      editor?: string
    }
  }

  /** `paper` is black on white, `ink` the other way round. */
  type ThemeName = 'paper' | 'ink' | 'wallpaper' | (string & {})
  type Source = 'search' | 'apps' | 'actions' | 'windows' | 'snippets' | 'files' | 'calc' | 'shell' | 'web' | (string & {})
  type MomentName = 'open' | 'close' | 'list' | 'view' | 'select' | 'press'
  type Command =
    | 'up' | 'down' | 'left' | 'right' | 'pageUp' | 'pageDown'
    | 'run' | 'nextAction' | 'previousAction' | 'nextTab' | 'previousTab' | 'back' | 'close'
  type Part =
    | 'input' | 'views' | 'buttons' | 'tabs' | 'results' | 'preview' | 'overview' | 'actions' | 'name' | 'toast' | 'glass'
    | 'icon' | 'thumb' | 'title' | 'subtitle' | 'kind' | 'verb' | 'tools'
  type CurveName = 'Linear' | 'Soft' | 'Quick' | 'Ease in' | 'Ease in and out' | 'Overshoot' | 'Pull back' | 'Spring' | 'Wobble' | 'Bounce'

  /** Settings and CSS under one name. */
  interface Style {
    /** Another style to start from. */
    extends?: string
    config?: Config
    css?: string
  }

  /** Returned from `run`: text is shown as a message, a list opens as a sub-list, an object opens as a page. */
  type Outcome =
    | void
    | string
    | Item[]
    | {
        title?: string
        html?: string
        /** Draw into `el`. The returned function runs when the page closes. */
        mount?: (el: HTMLElement) => void | (() => void)
      }
    /** From `exec`. Counts as nothing. */
    | { code: number | null; stdout: string }

  interface Action {
    label: string
    /** Shortcut while the item is selected, such as 'Ctrl+D'. */
    key?: string
    /** Name of a Material symbol for styles that draw actions as icons. */
    symbol?: string
    /** Text shown when the action asks for a second press. */
    confirm?: string
    /** Keep the launcher open afterwards. */
    stay?: boolean
    run: () => Outcome | Promise<Outcome>
  }

  interface Item {
    title: string
    subtitle?: string
    /**
     * An emoji, 'symbol:<name>', an image address, a #colour, or one of
     * 'image:<path>' for a picture file, 'file:<path>' for the icon Windows gives a file, 'app:<id>', 'clip:<id>', 'picture:<id>',
     * 'window:<hwnd>' for what a window shows and 'zone:<x,y,w,h>' for a part of the screen.
     */
    icon?: string
    kind?: string
    /** #rrggbb behind the picture until it has loaded. */
    tint?: string
    keywords?: string
    /** Section name above it. */
    group?: string
    /** Shown large, like a calculator result. */
    big?: string
    /** 0 is normal, higher comes first. */
    rank?: number
    /** Columns it takes in a grid. */
    span?: number
    /** Of its row in pixels, in place of look.sizes.row. */
    height?: number
    /** Set this to keep recents and pins when the title changes. */
    id?: string
    /** Draws next to the list while the item is selected. */
    preview?: (el: HTMLElement) => void | (() => void)
    run?: Action['run']
    /** Use instead of `run` for more than one button. The first one is Enter. */
    actions?: Action[]
  }

  /** An item that is already in a list. */
  type Listed = Item & { id: string; actions: Action[] }

  interface Clip {
    id: number
    kind: 'text' | 'link' | 'color' | 'image' | 'files'
    /** The first 4,000 characters. `alula.clipboard.full(id)` returns all of it. */
    text: string
    length: number
    /** Has formatting besides the text. */
    rich: boolean
    width: number
    height: number
    /** Program it was copied from. */
    app: string
    app_path: string
    pinned: boolean
    /** Milliseconds since 1970. */
    at: number
    /** Text found in an image. */
    ocr: string
  }

  interface Theme {
    scheme: 'dark' | 'light'
    /** Colours are written as #rrggbb. */
    bg: string
    text: string
    accent: string
    /** Builds every colour from this one and ignores the three above. */
    seed?: string
  }

  interface Knot {
    x: number
    y: number
    /** Incoming handle. */
    ix: number
    iy: number
    /** Outgoing handle. */
    ox: number
    oy: number
  }

  /**
   * A name, CSS such as 'cubic-bezier(.2, 0, 0, 1)' or 'linear(0, .4, 1)', 'spring(stiffness, damping, mass)',
   * a function from 0..1 to 0..1, or the points themselves.
   */
  type Curve =
    | CurveName
    | (string & {})
    | ((t: number) => number)
    | { kind: 'bezier'; knots: Knot[] }
    | { kind: 'spring'; stiffness: number; damping: number; mass: number }
    | { kind: 'samples'; values: number[] }

  interface Track {
    /**
     * `wipe` uncovers from the top, `split` from the middle line and `iris` as a circle from the search field. Only the last of them counts.
     * `liquid` is for open and close. `gather` is for rows and starts them all under the search field.
     */
    prop: 'opacity' | 'x' | 'y' | 'scale' | 'rotate' | 'tilt' | 'blur' | 'wipe' | 'split' | 'iris' | 'liquid' | 'gather'
    /** Value when the launcher is out of sight. */
    away: number
    /** When it starts and how long it takes, as fractions of the duration. */
    start?: number
    span?: number
    curve?: Curve
  }

  interface Moment {
    /** Milliseconds. A spring picks its own when this is missing. */
    duration?: number
    /** Delay between rows, in milliseconds. */
    stagger?: number
    curve?: Curve
    tracks?: Track[]
    /** Replaces the tracks. Animate `el` yourself and return the animation. `index` counts rows. */
    run?: (el: HTMLElement, index: number) => Animation | void
  }

  interface Emoji {
    char: string
    name: string
    /** Other words for it, with spaces in between. */
    words: string
    group: string
    /** The five skin tones from light to dark, for the ones that have them. */
    tones?: string[]
  }

  interface Picture {
    /** For the icon 'picture:<id>', a small copy of it. */
    id: string
    path: string
    width: number
    height: number
    /** Bytes. */
    size: number
    /** Last change, in milliseconds since 1970. */
    at: number
    /** Up to six main colours, as 0xRRGGBB and the share of the picture. Largest first. */
    colours: [colour: number, share: number][]
  }

  interface Library {
    list: Picture[]
    /** How many are still being read. */
    left: number
    /** Looks for new files now. */
    refresh(): Promise<void>
  }

  interface Entry {
    name: string
    path: string
    dir: boolean
    /** Bytes. */
    size: number
    /** Last change, in milliseconds since 1970. */
    at: number
  }

  interface Tab {
    id: string
    name: string
  }
}

declare const alula: {
  /** Adds a command to the search. */
  command(item: Alula.Item): void
  /** Called for each query. Returned items join the results. */
  provider(fn: (query: string) => Alula.Item[] | Promise<Alula.Item[]>): void
  /** A list of its own, opened by typing its prefix. With the id of a built-in source it changes that one. */
  source(
    id: Alula.Source,
    source: {
      name?: string
      /** What to type in front to search only this. */
      prefix?: string
      symbol?: string
      /** Puts it next to the search field with the others in `views`. */
      button?: boolean
      /** Shown above the list, in layouts with `tabs`. The id of the open one goes to `items`. */
      tabs?: Alula.Tab[] | ((text: string) => Alula.Tab[])
      /** Cells in place of rows. `width` is for the whole launcher, `ratio` is width by height of a cell. */
      grid?: boolean | { columns: number; rows: number; width?: number; ratio?: number }
      /** Said when the list is empty, or next to the tabs. */
      note?: string | ((text: string) => string)
      /** Draws after the tabs, again each time the text changes. */
      head?: (el: HTMLElement, text: string) => void | (() => void)
      /** Groups of `layout` to change while it is open. */
      layout?: Record<string, (Alula.Part | (string & {}))[]>
      items?: (text: string, tab: string) => Alula.Item[] | Promise<Alula.Item[]>
    },
  ): void
  /** Calls `items` again. Without a name, for the source that is open. */
  refresh(id?: Alula.Source): void
  /** Gets every list before it's shown and returns what to show. Leave items out, reorder them, change their text or buttons. */
  results(fn: (items: Alula.Listed[], query: string, source: Alula.Source) => Alula.Item[]): void
  /** Changes how well an item matches. 100 is an exact match, 0 drops it. */
  score(fn: (item: Alula.Listed, query: string, score: number) => number): void
  /**
   * A piece of the interface to place with `layout`. Parts inside `row` and `cell` get the item.
   * A built-in name replaces that part. The returned function runs when it goes away.
   */
  part(name: string, draw: (el: HTMLElement, item?: Alula.Item) => void | (() => void)): void
  /** Adds a style to pick with `style`. */
  style(name: string, style: Alula.Style): void
  /** Adds CSS, like style.css. */
  css(text: string): void
  /** Adds or replaces a symbol. `path` is an SVG path in the viewBox 0 -960 960 960, as in Material Symbols. */
  symbol(name: string, path: string): void
  /** Called for each new clip. Return text to replace it or false to drop it. Needs clipboard.record(). */
  onCopy(fn: (clip: Alula.Clip & { full(): Promise<string> }) => unknown): void

  on(event: 'open' | 'source', fn: (source: Alula.Source) => void): void
  /** `clip` is any change to the clipboard history, `reload` comes just before the files are read again. */
  on(event: 'close' | 'clip' | 'reload', fn: () => void): void
  on(event: 'query', fn: (query: string) => void): void
  on(event: 'select' | 'run', fn: (item: Alula.Listed) => void): void

  /** Works in any program. Keys look like 'Ctrl+Alt+J'. Shortcuts of Windows can be taken too. */
  hotkey(keys: string, fn: () => unknown): void
  every(ms: number, fn: () => unknown): void

  theme(id: string, theme: Alula.Theme): void
  /** Names a curve, to use it by that name in `motion`. */
  curve(name: string, curve: Alula.Curve): Alula.Curve
  motion(moment: Alula.MomentName, value: Alula.Moment): void
  /** Changes settings. While a plugin loads, config.js wins over it. Later calls win over everything until the next reload. */
  set(config: Alula.Config): void
  /** A copy of the settings in use. */
  readonly settings: any

  clipboard: {
    read(): Promise<string>
    write(text: string): Promise<void>
    /** Pastes into the window that was in front. */
    paste(text: string): Promise<void>
    /** Copies a picture file, or pastes it. Relative paths start in the config folder. */
    image(path: string, paste?: boolean): Promise<void>
    /** Keeps what you copy from now on. Without this nothing is kept. */
    record(options?: {
      images?: boolean
      /** Read the text in images. */
      ocr?: boolean
      /** How many clips, 500 if left out. Pinned ones don't count. */
      keep?: number
      /** For how long, 30 if left out. */
      days?: number
      /** Programs whose copies are never kept. Starts with four password managers. */
      ignore?: string[]
    }): void
    /** Newest first. `kind` can also be 'pinned'. */
    history(query?: string, options?: { kind?: Alula.Clip['kind'] | 'pinned' | (string & {}); limit?: number }): Promise<Alula.Clip[]>
    full(id: number): Promise<string>
    /** Pastes a clip as it was copied. */
    use(id: number, options?: { plain?: boolean; paste?: boolean }): Promise<void>
    update(id: number, text: string): Promise<void>
    pin(id: number, pinned?: boolean): Promise<void>
    remove(id: number): Promise<void>
    /** Removes everything but the pinned ones and returns how many. */
    clear(): Promise<number>
  }
  /**
   * All pictures in these folders and the ones inside. Small copies and main colours are made in the background,
   * and `changed` is called while that goes on.
   */
  pictures(folders: string[], changed?: (library: Alula.Library) => void): Alula.Library
  /** Sets the desktop picture. `here` is only the screen Alula is on. */
  wallpaper(path: string, options?: { here?: boolean; fit?: 'fill' | 'fit' | 'stretch' | 'center' | 'tile' | 'span' | null }): Promise<void>
  /** `~` is your user folder. Relative paths start in the config folder. */
  files: {
    list(folder: string): Promise<Alula.Entry[]>
    read(path: string): Promise<string>
    /** Makes the folders on the way. */
    write(path: string, text: string): Promise<void>
  }
  emoji(): Promise<Alula.Emoji[]>
  /** How well the query fits, up to 100, and which letters. Null if it doesn't. */
  match(query: string, text: string): { score: number; hits: number[] } | null
  /** A colour written as #hex, rgb(), hsl() and oklch(), in that order. Null if the text isn't one. */
  colour(text: string): { label: string; value: string }[] | null
  /** Address of the picture behind an icon such as 'file:C:\\a.txt', for <img>. */
  image(icon: string): string | null
  /** Values that survive a restart. Shared by all scripts. */
  store: {
    get(key: string, or?: unknown): any
    set(key: string, value: unknown): void
  }

  /** Opens a file, folder, program or link. */
  open(target: string, admin?: boolean): Promise<void>
  /** Runs a program without a window. */
  exec(program: string, args?: string[], cwd?: string): Promise<{ code: number | null; stdout: string; stderr: string }>
  /** Runs a command in a new terminal window. */
  terminal(command: string): Promise<void>
  /** Like the browser's fetch, without CORS limits. */
  fetch(input: string | URL | Request, init?: RequestInit): Promise<Response>
  notify(title: string, body?: string): Promise<void>

  show(source?: Alula.Source): Promise<void>
  hide(): void
  /** Presses keys in the window in front, such as 'Ctrl+Shift+T' or 'Ctrl+K Ctrl+C'. */
  send(keys: string): Promise<void>
  type(text: string): Promise<void>
  /** Replaces the search text. */
  query(text: string): void
  /** Leaves the sub-list or page that is open. */
  back(): void
  readonly state: { open: boolean; query: string; source: Alula.Source; item?: Alula.Listed }
  /** Every source by id. */
  readonly sources: Record<string, { name: string; symbol: string; prefix: string }>
  toast(text: string): void
  /** Asks for one line of text. Null when dismissed. */
  ask(question: string, initial?: string): Promise<string | null>
  /** Copies and shows a message. */
  copy(text: string): Promise<void>
  /** Runs a result by name or id, 'open:<target>' or 'run:<command line>', like `hotkeys`. */
  run(action: string): Promise<void>
  /** Writes to alula.log. */
  log(...values: unknown[]): void
  /** Any command of the native side. The useful ones are in the API reference. */
  call(command: string, args?: Record<string, unknown>): Promise<any>
}
