# Options

Everything `config.js` can export, with its default. All of it is optional.

## look

| Option | Default | |
|---|---|---|
| `theme` | `''` | `'paper'`, `'ink'`, `'wallpaper'`, a name from [alula.theme](./look#themes), a pair of names for light and dark Windows, or `{ scheme, bg, text, accent }`. Empty follows Windows |
| `accent` | `''` | `'#rrggbb'` in place of the accent of the theme |
| `palette` | `'auto'` | How the [colour roles](./look#css) are made: `tonal-spot`, `neutral`, `vibrant`, `expressive`, `fidelity`, `content`, `monochrome`, `rainbow`, `fruit-salad` |
| `font` | `''` | Any installed font |
| `emoji` | `'twemoji'` | `'system'` draws emoji with the font of Windows |
| `placeholder` | `'Search'` | Text in the empty field |
| `scale` | `1` | Size of everything |
| `width` | `720` | In pixels |
| `place` | `'upper'` | `'center'`, `'top'`, or `[across, down]` from 0 to 1 |
| `monitor` | `'cursor'` | The screen with the cursor, `'active'` for the one with the window in front, `'primary'`, or a number from 1 |
| `glass` | `0` | From 0, solid, to 100, which shows the most of the blurred screen behind |
| `icons` | `'sharp'` | Or `'rounded'` |

### look.sizes

| Option | Default | |
|---|---|---|
| `row` | `40` | Height of a result |
| `gap` | `0` | Between results |
| `label` | `30` | Height of a section name. 0 leaves them out |
| `cell` | `48` | Side of a cell in a grid |
| `icon` | `22` | |
| `max` | `440` | Results stop growing here and scroll |
| `window` | `236` | Width of one window in `overview` |

## What is listed

### search

What the plain search covers. Remove what you don't need.

```js
search: ['calc', 'windows', 'apps', 'actions', 'snippets', 'links', 'files', 'web']
```

### home

What is listed before you type.

```js
home: ['timers', 'pins', 'recent', 'windows']
```

### pins, hidden, aliases

```js
pins: ['Terminal', 'file:D:\\Notes\\todo.txt'],
hidden: ['Sign out', 'Bluetooth'],
aliases: { 'Visual Studio Code': 'vs' },
```

Results go by title or id. All three are empty by default.

### limits

The most to list of each kind. `results` is for the plain search.

```js
limits: { results: 14, recent: 7, windows: 10, files: 6 }
```

### views

Sources that get a button next to the search field. Plugins add theirs with `button`.

```js
views: ['files', 'actions']
```

### prefixes

Characters that send the rest of the text to one source.

```js
prefixes: { actions: '/', apps: '>', files: '~', calc: '=', shell: '$', web: '?' }
```

`windows` and `snippets` have none, but can get one.

## links

Web searches and bookmarks. `%s` is what you type after the key. Google is the only one there at first, and your list replaces it.

```js
links: [
  { key: 'g', name: 'Google', url: 'https://www.google.com/search?q=%s' },
  { key: 'mail', name: 'Mail', url: 'https://mail.example.com' },
]
```

## snippets

Text to paste, found by key or name. `{date}`, `{isodate}`, `{time}`, `{clipboard}` and `{uuid}` are filled in.

```js
snippets: [{ key: 'sig', name: 'Signature', text: 'Kind regards,\nSam\n{date}' }]
```

## files

| Option | Default | |
|---|---|---|
| `on` | `true` | |
| `roots` | `[]` | Folders to index. Empty means your user folder |
| `skip` | `['node_modules', 'target', 'dist', 'build', '__pycache__', 'venv', 'AppData', '$RECYCLE.BIN']` | Folder names to leave out |

## general

| Option | Default | |
|---|---|---|
| `autostart` | `true` | Start with Windows |
| `update` | `true` | Install [new versions](./updates) while you are away |
| `hideOnBlur` | `true` | Close when another window gets the focus |
| `toast` | `2600` | How long messages stay, in milliseconds |
| `shell` | `'powershell'` | For command lines. Or `'pwsh'`, `'cmd'` |
| `editor` | `''` | Program that opens the config folder, by name or path |

## On other pages

| Option | |
|---|---|
| `hotkeys`, `keys` | [Shortcuts and keys](./shortcuts) |
| `layout` | [Layout](./layout) |
| `motion` | [Motion](./motion) |
| `style` | [Styles](./look#styles), `'square'` by default |

The defaults are one file, [defaults.json](https://github.com/treacheryy/alula/blob/main/src/defaults.json).
