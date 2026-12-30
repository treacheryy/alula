# API

Every script gets an `alula` object. `alula.d.ts` in your config folder has the same list with full types, and your editor completes from it.

## Adding things

| Call | |
|---|---|
| `command(item)` | [A command](./commands) |
| `source(id, source)` | [A list with a prefix](./sources) |
| `provider(fn)` | [Results for the plain search](./results#adding-to-the-search) |
| `results(fn)`, `score(fn)` | [Change lists and their order](./results) |
| `part(name, draw)` | [A part for the layout](./layout#your-own-parts) |
| `style(name, style)` | [Settings and CSS under a name](./look#styles) |
| `theme(name, theme)` | [Colours under a name](./look#themes) |
| `css(text)` | CSS, like style.css |
| `symbol(name, path)` | [A symbol](./look#symbols) |
| `curve(name, curve)`, `motion(moment, value)` | [Animation](./motion) |
| `hotkey(keys, fn)` | A shortcut for a function |
| `every(ms, fn)` | Repeats until the next reload |
| `set(config)` | Settings, as in config.js. While a plugin loads, config.js wins over it. Later calls win over everything until the next reload |

## Events

`alula.on(event, fn)`

| Event | `fn` gets |
|---|---|
| `open` | The source it opened with |
| `close` | |
| `source` | The source that is now open |
| `query` | The text |
| `select`, `run` | The item |
| `clip` | Something in the clipboard history changed |
| `reload` | The files are about to be read again. Clean up here |

## The launcher

| Call | |
|---|---|
| `show(source)`, `hide()` | |
| `query(text)` | Replaces what is typed |
| `back()` | Leaves an open list or page |
| `refresh(id)` | Asks a source for its items again |
| `toast(text)` | A message in the launcher |
| `ask(question, initial)` | One line of text, or null |
| `run(name)` | Anything `hotkeys` can name |
| `state` | `{ open, query, source, item }` right now |
| `sources` | Name, symbol and prefix of every source, by id |
| `settings` | A copy of the settings in use |

## The PC

| Call | |
|---|---|
| `open(target, admin)` | A file, folder, program or link |
| `exec(program, args, cwd)` | Runs hidden, returns `{ code, stdout, stderr }` |
| `terminal(command)` | Runs in a new terminal window |
| `send(keys)`, `type(text)` | Into the window in front |
| `notify(title, body)` | A Windows notification |
| `wallpaper(path, { here, fit })` | [Sets the desktop picture](./pictures#desktop-pictures) |
| `pictures(folders, changed)` | [All pictures in some folders](./pictures) |
| `fetch(url, init)` | Like the one in browsers, without CORS limits |

## Files and values

Paths start with a drive, with `~` for your user folder, or in the config folder if they do neither.

| Call | |
|---|---|
| `files.list(folder)` | `{ name, path, dir, size, at }` for each |
| `files.read(path)`, `files.write(path, text)` | |
| `store.get(key, or)`, `store.set(key, value)` | Values that survive a restart, shared by all scripts |

## Clipboard

| Call | |
|---|---|
| `clipboard.read()`, `.write(text)`, `.paste(text)` | The clipboard as it is now |
| `clipboard.image(path, paste)` | Copies a picture file |
| `copy(text)` | Copies and says so |
| `clipboard.record(options)` | [Starts the history](./clipboard) |
| `clipboard.history(query, { kind, limit })` | Clips, newest first. `kind` can also be `'pinned'` |
| `clipboard.full(id)` | All of the text |
| `clipboard.use(id, { plain, paste })` | Pastes a clip as it was copied |
| `clipboard.update(id, text)`, `.pin(id, on)`, `.remove(id)`, `.clear()` | |
| `onCopy(fn)` | [Sees each new clip](./clipboard#changing-clips-on-the-way-in) |

## Helpers

| Call | |
|---|---|
| `match(query, text)` | `{ score, hits }` the way the search does it, or null |
| `colour(text)` | The colour as #hex, rgb(), hsl() and oklch(), or null |
| `emoji()` | [All emoji](./emoji) |
| `image(icon)` | Address of the picture behind an icon, for `<img>` |
| `log(...values)` | Adds a line to `alula.log` |

## call

`alula.call(command, args)` reaches the native side directly. These have no function of their own and can change between versions:

| Command | Arguments | Returns |
|---|---|---|
| `windows_list` | | `{ hwnd, title, path, minimized }` for each open window |
| `window_focus`, `window_close` | `{ hwnd }` | |
| `window_snap` | `{ to }`, a name such as `left` or shares of the screen such as `'0,0,.6,1'` | |
| `processes_list` | | `{ pid, name, path, memory }` |
| `process_end` | `{ pid }` | |
| `apps_list` | | `{ id, name, path }` |
| `files_search` | `{ query, limit }` | `{ path, name, dir, score }` |
| `reveal` | `{ path }` | Shows a file in its folder |
| `system` | `{ action }`, such as `lock`, `mute`, `play` or `dark-mode` | |
| `calc` | `{ query }` | `{ text }` or null |
