# Scripting

There is no settings window. `config.js`, `style.css` and the `.js` and `.css` files in `plugins` are all there is. The scripts run inside the launcher as ES modules with an `alula` object. Saving any of the files reloads all of them.

Type `edit config` in the launcher or press Ctrl+, to open the folder in VS Code, VSCodium or Cursor, or `config.js` in Notepad if none of them is installed. `general.editor` picks another program. `alula.d.ts` and `jsconfig.json` are there so VS Code completes and checks everything on this page.

## When something is wrong

Errors show up with their file and line, misspelt options and unknown styles, themes and curves with their name. You see them in the launcher, or as a Windows notification if it's closed. They are also written to `alula.log`, which starts empty each time Alula does. `alula.log(value)` writes to it too. If `config.js` can't run, the last version that did stays in use.

The command `inspect` opens the browser devtools on the launcher and keeps it open, to try CSS and see which class is where. Set `general: { hideOnBlur: false }` to keep it open while you work in an editor.

## Settings

`config.js` exports an object. A setting comes from the first of these that has it:

1. `alula.set()` called while Alula runs
2. `config.js`
3. plugins
4. the style
5. the defaults, listed in [defaults.json](../src/defaults.json)

`pins`, `hidden` and `aliases` take results by title or id:

```js
pins: ['Spotify', 'file:D:\\Notes\\todo.txt'],
hidden: ['Sign out', 'Bluetooth'],
aliases: { 'Visual Studio Code': 'vs' },
```

## Shortcuts

`hotkeys` maps keys to what they do in every program.

| Value | Does |
|---|---|
| `'files'` | Opens a source. `'clipboard'`, `'emoji'` and `'wallpapers'` have to be in `modules` |
| `'lock'`, `'snap-left'`, `'Spotify'` | Runs a command or an app by name |
| `'file:D:\\Notes\\todo.txt'` | Opens a file |
| `'send:Ctrl+K Ctrl+C'` | Presses keys, one combination after another |
| `'type:Kind regards'` | Types text |
| `'open:https://example.com'` | Opens a link, folder or program |
| `'run:ipconfig'` | Runs a command line in a terminal |
| `() => alula.exec('git', ['pull'], 'D:\\Work')` | Calls a function |
| `'none'` | Blocks the shortcut |
| `null` | Gives it back to Windows |

A combination is any of `Ctrl`, `Alt`, `Shift` and `Super` with one key, such as `Super+Shift+S`, `Ctrl+Alt+Num5`, `F13` or `MediaNext`. One modifier by itself means a tap of it. Commands that ask for a second press in the launcher, such as `'shutdown'`, run at once from a shortcut.

Commands you can name: `lock`, `sleep`, `screen-off`, `restart`, `shutdown`, `signout`, `screenshot`, `colour`, `password`, `uuid`, `random-wallpaper`, `edit`, `inspect`, and the title of any other result.

`keys` is for the keys inside the launcher. Next to commands, sources and names it takes functions, which get what is selected:

```js
keys: {
  'Ctrl+J': 'down',
  'Ctrl+K': 'up',
  'Ctrl+M': 'mute',
  'Ctrl+G': ({ item, query }) => alula.open(`https://www.google.com/search?q=${encodeURIComponent(item?.title ?? query)}`),
}
```

`up`, `down`, `left`, `right`, `pageUp`, `pageDown`, `run`, `nextAction`, `previousAction`, `nextTab`, `previousTab`, `back` and `close` are the commands.

## Layout

A layout is a tree of names. A name with its own entry is a group, any other name is a part. `window` is the root, `row` and `cell` are drawn once for each result.

```js
layout: {
  window: ['panel', 'toast'],
  panel: ['bar', 'content'],
  bar: ['input', 'clock'],
  content: ['results', 'preview'],
  row: ['icon', 'title', 'kind'],
}
```

A group can look different for one source. `'panel:files'` is used in place of `panel` while files are open, and `'cell:wallpapers': ['thumb', 'title']` puts names on the wallpapers.

Built-in parts are `input`, `views`, `buttons`, `shape`, `tabs`, `results`, `preview`, `overview`, `actions`, `name`, `toast` and `glass`. In rows and cells there are `icon`, `thumb` (the icon as a picture that fills the cell), `title`, `subtitle`, `kind`, `verb` and `tools`. Each group and part has its name as its CSS class. The highlight behind the selected row is `.mark`.

The `clock` above is a part of your own:

```js
alula.part('clock', (el) => {
  const show = () => (el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
  show()
  const timer = setInterval(show, 1000)
  return () => clearInterval(timer)
})
```

Use the name of a built-in part to replace it. In a row or cell the second argument is the item.

`look.place` puts the launcher anywhere on the screen, `[0, 0]` is the top left corner and `[1, 1]` the bottom right. `look.monitor` picks the screen.

## Styles

`square` and `material` are built in. A style is settings and CSS under one name:

```js
alula.style('thin', {
  extends: 'square',
  config: { look: { width: 560, sizes: { row: 32, icon: 18 } }, layout: { content: ['results'] } },
  css: '.panel { border-width: 2px; }',
})
```

Pick it with `style: 'thin'`. For small changes `style.css` is enough. It wins over the CSS of the style. `alula.css(text)` does the same from a script.

```js
alula.theme('puffin', { scheme: 'dark', bg: '#1c2128', text: '#f4f5f2', accent: '#ff8a4c' })
```

## Commands

```js
alula.command({
  title: 'Recent commits',
  icon: 'symbol:code',
  keywords: 'git log',
  run: async () => {
    const { stdout } = await alula.exec('git', ['log', '--format=%h %s', '-20'], 'C:\\code\\site')
    return stdout.trim().split('\n').map((line) => ({ title: line, run: () => alula.copy(line.split(' ')[0]) }))
  },
})
```

| `run` returns | Result |
|---|---|
| nothing | The launcher closes |
| a string | Shown as a message |
| a list of items | Opens as a list |
| `{ title, html }` or `{ title, mount(el) }` | Opens as a page you draw |

Use `actions` in place of `run` to give an item several buttons. An action can have a `key`, ask for a second press with `confirm`, or keep the launcher open with `stay`.

`icon` takes an emoji, `symbol:` with a name from [symbols.json](../src/ui/symbols.json), an image address, a `#colour` or `file:C:\path`. `alula.symbol('bird', 'M480-80...')` adds a symbol, with the path from the SVG of any [Material symbol](https://fonts.google.com/icons).

A page can hold anything:

```js
alula.command({
  title: 'Stopwatch',
  icon: 'symbol:timer',
  run: () => ({
    mount(el) {
      const from = performance.now()
      el.style.cssText = 'display: grid; place-items: center; font-size: 72px'
      const tick = setInterval(() => (el.textContent = ((performance.now() - from) / 1000).toFixed(1)), 100)
      return () => clearInterval(tick)
    },
  }),
})
```

## Sources

A source is a list behind a prefix:

```js
alula.source('notes', {
  name: 'Notes',
  prefix: '!',
  items: async (text) => {
    const { stdout } = await alula.exec('cmd', ['/c', 'dir', '/b', 'D:\\Notes'])
    return stdout.trim().split(/\r?\n/).filter((n) => n.includes(text)).map((n) => ({ title: n, run: () => alula.open(`D:\\Notes\\${n}`) }))
  },
})
```

Name it in `views` for a button, in `grids` to show cells, and in `hotkeys` for a shortcut.

The id of a built-in source changes that one: `alula.source('clipboard', { name: 'Clips', prefix: 'v ' })`. With `items` it replaces the list.

A source with pictures can set the size of its grid. This one shows a folder of screenshots, five in a row:

```js
alula.source('shots', {
  name: 'Screenshots',
  prefix: '!',
  grid: { columns: 5, rows: 3, width: 1100, ratio: 16 / 9 },
  items: async () => (await alula.store.get('shots', [])).map((url) => ({ title: url, icon: url, tint: '#222222', run: () => alula.open(url) })),
})
```

It also needs `grids: ['emoji', 'wallpapers', 'shots']` and `'cell:shots': ['thumb']` in `layout`.

`alula.provider(async (query) => [...])` adds results to the plain search. It runs on every key press, so return early when the query isn't for you.

## Results

`alula.results` gets every list just before it's drawn and returns the one to draw. It can drop, sort and rename, and give any item more buttons:

```js
alula.results((items, query, source) =>
  items
    .filter((i) => i.kind !== 'Windows settings' || query.length > 3)
    .map((i) => (i.kind === 'App' ? { ...i, actions: [...i.actions, { label: 'Search the web', symbol: 'language', run: () => alula.open(`https://www.google.com/search?q=${i.title}`) }] } : i)),
)
```

`alula.score((item, query, score) => ...)` runs earlier, for each item that could match, and returns the score to use. An exact match is 100, a match at the start of a word about 75, and 0 drops the item. `limits` sets how many get through.

## Clipboard

`onCopy`, `transform` and `history` need `'clipboard'` in `modules`.

```js
alula.onCopy((clip) => {
  if (clip.app === 'KeePassXC') return false        // drop it
  if (clip.kind === 'text') return clip.text.trim() // or change it
})

alula.transform('Bullets', (text) => text.replace(/^/gm, '- '))

await alula.clipboard.history('invoice')
```

`clip.text` holds the first part of the text. `await clip.full()` returns all of it. Returning text changes the saved clip, not what is on the clipboard right now.

## Wallpapers

These need `'wallpapers'` in `modules`. `alula.run('random-wallpaper')` picks one, so this changes it every half hour:

```js
alula.every(30 * 60_000, () => alula.run('random-wallpaper'))
```

`alula.call('walls_list')` returns every picture as `{ id, path, width, height, size, at, colours }`. `colours` holds up to six pairs of a colour, as a number, and its share of the picture. `alula.call('wall_set', { path, here: false })` sets one, with `here: true` only on the screen Alula is on.

```js
alula.command({
  title: 'Dark wallpaper',
  icon: 'symbol:bedtime',
  run: async () => {
    const dark = (await alula.call('walls_list')).filter((w) => w.colours[0][0] < 0x303030)
    if (dark.length) await alula.call('wall_set', { path: dark[Math.floor(Math.random() * dark.length)].path, here: false })
  },
})
```

## Animation

```js
alula.curve('Stairs', (t) => Math.floor(t * 5) / 5)

alula.motion('open', {
  duration: 600,
  curve: 'spring(220, 14)',
  tracks: [
    { prop: 'opacity', away: 0, span: 0.3 },
    { prop: 'y', away: -60 },
    { prop: 'rotate', away: 3, start: 0.1, span: 0.9, curve: 'Stairs' },
  ],
})
```

Moments are `open`, `close`, `list`, `view`, `select` and `press`. `away` is the value while hidden, `start` and `span` are fractions of the duration. The same objects work under `motion.moments` in `config.js`.

A curve is one of

- a name: `Linear`, `Soft`, `Quick`, `Ease in`, `Ease in and out`, `Overshoot`, `Pull back`, `Spring`, `Wobble`, `Bounce`, or one of yours
- CSS: `cubic-bezier(.2, 0, 0, 1)` or `linear(0, .4, 1)`
- `spring(stiffness, damping, mass)`, which also sets the duration if you leave it out
- a function from 0..1 to 0..1
- a graph with as many points as you like, `{ kind: 'bezier', knots: [{ x, y, ix, iy, ox, oy }, ...] }`, where `ix, iy` and `ox, oy` are the handles before and after each point

| `prop` | Does |
|---|---|
| `opacity`, `x`, `y`, `scale`, `rotate`, `tilt`, `blur` | What the name says |
| `wipe` | Uncovers from the top edge |
| `split` | Opens from the middle line |
| `iris` | Opens as a circle from the search field |
| `liquid` | Pulls the panel out of a drop, in `open` and `close` |
| `gather` | Starts every row under the search field, in `list` |

`wipe`, `split` and `iris` all cut the panel, so only one of them works at a time.

`run` takes over completely. It gets the element and returns the animation, so Alula can wait for it:

```js
alula.motion('close', { run: (el) => el.animate([{}, { transform: 'translateY(40px) skewX(8deg)', opacity: 0 }], 180) })
```

## The rest

| Call | Does |
|---|---|
| `alula.on('open' \| 'close' \| 'query' \| 'select' \| 'run', fn)` | Tells you when it happens |
| `alula.run('lock')` | Runs anything `hotkeys` can name |
| `alula.hotkey('Ctrl+Alt+J', fn)` | The same as a function in `hotkeys` |
| `alula.send(keys)`, `alula.type(text)` | Presses keys or types in the window in front |
| `alula.set(config)`, `alula.settings` | Changes settings until the next reload, reads them |
| `alula.every(ms, fn)` | Repeats until the next reload |
| `alula.store.get(key, or)`, `.set(key, value)` | Values that survive a restart |
| `alula.exec(program, args, cwd)` | Runs hidden, returns `{ code, stdout, stderr }` |
| `alula.terminal(command)` | Runs in a new terminal |
| `alula.open(target, admin)` | Opens a file, folder, program or link |
| `alula.fetch(url, init)` | Web request without CORS limits |
| `alula.ask(question)` | One line of text, or null |
| `alula.toast(text)`, `alula.notify(title, body)` | Message in the launcher, or from Windows |
| `alula.show(source)`, `alula.hide()`, `alula.query(text)` | Drives the launcher |
| `alula.clipboard.read()`, `.write(text)`, `.paste(text)` | Current clipboard |
| `alula.log(...values)` | Adds a line to `alula.log` |
| `alula.call(command, args)` | Calls the native side |

Commands for `alula.call` that have no function of their own:

| Command | Arguments | Returns |
|---|---|---|
| `windows_list` | | Open windows, `{ hwnd, title, path, minimized }` |
| `window_focus`, `window_close` | `{ hwnd }` | |
| `window_snap` | `{ to }`, a name such as `left` or fractions of the screen such as `'0,0,.6,1'` | |
| `processes_list`, `process_end` | `{ pid }` for the second | `{ pid, name, path, memory }` |
| `apps_list` | | `{ id, name, path }` |
| `files_search` | `{ query, limit }` | `{ path, name, dir, score }` |
| `system` | `{ action }`: `lock`, `sleep`, `mute`, `volume-up`, `play`, `next`, `dark-mode` and the rest | |
| `calc` | `{ query }` | `{ text }` or null |

They are defined in [src-tauri/src](../src-tauri/src) and can change between versions.
