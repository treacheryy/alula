// Types for config.js and plugins. Alula rewrites this file when it starts.

declare namespace Alula {
  /** Everything is optional. What you leave out comes from the style, then from the defaults. */
  interface Config {
    /** 'square', 'material' or one added with alula.style(). */
    style?: string
    /** Off unless named here. */
    modules?: ('clipboard' | 'emoji' | 'wallpapers')[]
    look?: {
      /** A theme name, a pair for light and dark Windows, or colours. 'wallpaper' follows the desktop picture. */
      theme?: ThemeName | [ThemeName, ThemeName] | Partial<Theme>
      /** #rrggbb. Replaces the accent of the theme. */
      accent?: string
      /** How Material colours are built from the accent or the wallpaper. */
      palette?: 'auto' | 'tonal-spot' | 'neutral' | 'vibrant' | 'expressive' | 'fidelity' | 'content' | 'monochrome' | 'rainbow' | 'fruit-salad'
      /** Any installed font. */
      font?: string
      placeholder?: string
      /** 1 is normal size. */
      scale?: number
      /** Pixels. The material style sizes itself. */
      width?: number
      /** Or [across, down], each from 0 to 1. [1, 0] is the top right corner. */
      place?: 'upper' | 'center' | 'top' | [number, number]
      /** The one with the cursor, with the window in front, the primary one, or a number from 1. */
      monitor?: 'cursor' | 'active' | 'primary' | number
      /** 0 is solid, 100 shows the most of the blurred screen behind. */
      glass?: number
      icons?: 'sharp' | 'rounded'
      /** Circles that grow from where you click. Drawn by the CSS of the style. */
      ripple?: boolean
      sizes?: {
        row?: number
        gap?: number
        /** Height of a section name. 0 leaves them out. */
        label?: number
        /** Side of a cell in a grid. */
        cell?: number
        /** Height of rows with a copied image. 0 keeps them as high as the rest. */
        image?: number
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
    /** Source to the shape behind its symbol, in styles that have one. */
    shapes?: Record<string, Shape>
    /** What the plain search covers. */
    search?: ('calc' | 'windows' | 'apps' | 'actions' | 'snippets' | 'links' | 'files' | 'web')[]
    /** What is listed before you type. */
    home?: ('timers' | 'pins' | 'recent' | 'windows')[]
    /** Sources shown as cells, not rows. */
    grids?: Source[]
    /** Sources that get a button next to the search field. */
    views?: Source[]
    /** Characters that send the rest of the text to one source. */
    prefixes?: Partial<Record<Source, string>>
    /**
     * Shortcuts that work in every program, also ones Windows uses itself such as 'Super+V'. 'Super' alone is a tap of the Win key.
     * They can go to a source ('clipboard'), run a result by name ('lock', 'snap-left', 'Spotify'), press keys ('send:Ctrl+W'),
     * type text ('type:hello'), open something ('open:https://example.com'), run a command line ('run:ipconfig') or call a function.
     * 'none' blocks the shortcut and null gives it back to Windows.
     */
    hotkeys?: Record<string, Source | null | (() => unknown)>
    /**
     * Keys inside the launcher, by combination. null turns one off. Takes a command, a source, a result by name, 'open:', 'run:',
     * or a function that gets the selected item.
     */
    keys?: Record<string, Command | Source | null | ((at: { item?: Item; query: string; source: Source }) => unknown)>
    motion?: { feel?: Feel; speed?: number; respectSystem?: boolean; moments?: Partial<Record<MomentName, Moment>> }
    clipboard?: {
      on?: boolean
      images?: boolean
      /** Read the text in images. */
      ocr?: boolean
      /** How many clips to keep. Pinned ones don't count. */
      keep?: number
      days?: number
      /** Programs whose copies are never saved. */
      ignore?: string[]
    }
    emoji?: {
      /** 0 is yellow, 1 to 5 go from light to dark. */
      tone?: 0 | 1 | 2 | 3 | 4 | 5
      art?: 'twemoji' | 'system'
    }
    files?: {
      on?: boolean
      /** Folders to index. Empty means your user folder. */
      roots?: string[]
      /** Folder names to leave out. */
      skip?: string[]
    }
    wallpapers?: {
      /** Looked through with everything inside. `~` is your user folder. Empty means Documents\\Wallpapers. */
      folders?: string[]
      columns?: number
      /** Visible at once, the rest scrolls. */
      rows?: number
      /** Width of the launcher while wallpapers are open. */
      width?: number
      /** 'colour' goes from red to pink, then brown, black, grey and white. */
      sort?: 'colour' | 'newest' | 'brightness' | 'name' | 'size' | 'shuffle'
      /** How Windows places the picture. 'keep' leaves that setting as it is. */
      fit?: 'fill' | 'fit' | 'stretch' | 'center' | 'tile' | 'span' | 'keep'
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
    limits?: { results?: number; recent?: number; windows?: number; files?: number; clips?: number; emoji?: number }
    general?: {
      /** Start with Windows. On by default. */
      autostart?: boolean
      hideOnBlur?: boolean
      /** How long messages stay, in milliseconds. */
      toast?: number
      shell?: 'powershell' | 'pwsh' | 'cmd'
      /** Program for "Edit config.js", by name or path. Empty tries VS Code, VSCodium and Cursor, then Notepad. */
      editor?: string
    }
  }

  type ThemeName = 'paper' | 'ink' | 'jay' | 'kingfisher' | 'flamingo' | 'lapwing' | 'heron' | 'goldfinch' | 'wallpaper' | (string & {})
  type Source = 'search' | 'apps' | 'actions' | 'windows' | 'snippets' | 'files' | 'calc' | 'shell' | 'web' | 'clipboard' | 'emoji' | 'wallpapers' | (string & {})
  type Feel = 'Plain' | 'Expressive' | 'Liquid' | 'Spring' | 'Bounce' | 'Elastic' | 'Unfold' | 'Swing' | 'Shutter' | 'Fade' | 'None'
  type MomentName = 'open' | 'close' | 'list' | 'view' | 'select' | 'press'
  type Command =
    | 'up' | 'down' | 'left' | 'right' | 'pageUp' | 'pageDown'
    | 'run' | 'nextAction' | 'previousAction' | 'nextTab' | 'previousTab' | 'back' | 'close'
  type Part =
    | 'input' | 'views' | 'buttons' | 'shape' | 'tabs' | 'results' | 'preview' | 'overview' | 'actions' | 'name' | 'toast' | 'glass'
    | 'icon' | 'thumb' | 'title' | 'subtitle' | 'kind' | 'verb' | 'tools'
  type Shape =
    | 'circle' | 'square' | 'pill' | 'gem' | 'sunny' | 'verySunny' | 'cookie4' | 'cookie6' | 'cookie7' | 'cookie9' | 'cookie12' | 'clover4' | 'clover8'
    | 'burst' | 'softBurst' | 'flower' | 'puffyDiamond' | 'pixelCircle' | 'diamond' | 'pentagon' | 'arch' | 'heart' | 'ghostish'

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
    /** An emoji, 'symbol:<name>', an image address, a #colour, 'app:<id>', 'file:<path>' or 'zone:<x,y,w,h>'. */
    icon?: string
    kind?: string
    keywords?: string
    /** Section name above it. */
    group?: string
    /** Shown large, like a calculator result. */
    big?: string
    /** 0 is normal, higher comes first. */
    rank?: number
    /** Set this to keep recents and pins when the title changes. */
    id?: string
    /** Draws next to the list while the item is selected. */
    preview?: (el: HTMLElement) => void | (() => void)
    run?: Action['run']
    /** Use instead of `run` for more than one button. The first one is Enter. */
    actions?: Action[]
    /** Set on clips. */
    clip?: Clip
  }

  /** An item that is already in a list. */
  type Listed = Item & { id: string; actions: Action[] }

  interface Clip {
    id: number
    kind: 'text' | 'link' | 'color' | 'image' | 'files'
    /** The first part of the text. `full()` in onCopy returns all of it. */
    text: string
    length: number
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

  type Transform = (text: string) => string | Promise<string>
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
      prefix?: string
      symbol?: string
      shape?: Alula.Shape
      /** Filters shown above the list, in layouts with `tabs`. */
      tabs?: { id: string; name: string }[]
      items?: (text: string, tab: string) => Alula.Item[] | Promise<Alula.Item[]>
    },
  ): void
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
  /** Adds a button to the clipboard editor. */
  transform(name: string, fn: Alula.Transform): void
  /** Called for each new clip. Return text to replace it or false to drop it. */
  onCopy(fn: (clip: Alula.Clip & { full(): Promise<string> }) => unknown): void

  on(event: 'open', fn: (source: Alula.Source) => void): void
  on(event: 'close', fn: () => void): void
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
    history(query?: string, limit?: number): Promise<Alula.Clip[]>
  }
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
  toast(text: string): void
  /** Asks for one line of text. Null when dismissed. */
  ask(question: string, initial?: string): Promise<string | null>
  /** Copies and shows a message. */
  copy(text: string): Promise<void>
  /** Runs a result by name or id, 'open:<target>' or 'run:<command line>', like `hotkeys`. */
  run(action: string): Promise<void>
  /** Writes to alula.log. */
  log(...values: unknown[]): void
  /** Any command of the native side. docs/scripting.md lists the useful ones. */
  call(command: string, args?: Record<string, unknown>): Promise<any>
}
