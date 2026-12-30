# Sources

A source is a list with a prefix of its own. Typing the prefix opens it, like `~` does for files.

<Try name="notes" type="!" />

`items` gets the text after the prefix and returns the list, or a promise of it. `button` puts the source next to the search field, and the id works as a shortcut:

```js
hotkeys: { 'Ctrl+Alt+N': 'notes' }
```

## What an item can have

| Field | |
|---|---|
| `title` | The only one it needs |
| `subtitle`, `kind`, `icon` | See [icons](./commands#icons) |
| `run` or `actions` | As in a [command](./commands#actions) |
| `group` | Items with the same one get a section name above them |
| `preview(el)` | Draws next to the list while it is selected |
| `keywords` | Other words that find it |
| `rank` | 0 is normal, higher comes first |
| `big` | Text shown large, like the answer of a sum |
| `height` | Of its row, in pixels |
| `span` | How many columns it takes in a grid |
| `tint` | A colour to show until its picture has loaded |
| `id` | Keeps pins and recents when the title changes |

## Tabs

```js
tabs: [{ id: '', name: 'All' }, { id: 'open', name: 'Open' }],
items: (text, tab) => tickets.filter((t) => !tab || t.state === tab)
```

The id of the open tab is the second argument of `items`. `tabs` can be a function of the text, if they change. `head(el, text)` draws after them, for buttons of your own.

## Grids

`grid: true` shows cells of `look.sizes.cell`. For pictures give it a shape:

```js
grid: { columns: 4, rows: 3, width: 860, ratio: 3 / 2 }
```

`rows` are visible at once and the rest scrolls. `width` is for the whole launcher while the source is open, `ratio` is width by height of a cell. The [picture grid](./pictures) uses it.

## Its own layout

`layout` changes groups of the [layout](./layout) while the source is open:

```js
layout: { cell: ['thumb', 'title'], content: ['results'] }
```

## Keeping it current

`items` runs again when the text or the tab changes, and after an action with `stay`. When the data changes by itself, call `alula.refresh('notes')`. `note` is said when the list is empty, or next to the tabs.

To load something when it opens:

```js
alula.on('source', (id) => id === 'notes' && load())
```

## Built-in sources

The id of a built-in source changes that one. This gives commands another name and prefix:

```js
alula.source('actions', { name: 'Commands', prefix: '.' })
```

With `items` it replaces the list. The ids are `search`, `apps`, `actions`, `windows`, `snippets`, `files`, `calc`, `shell` and `web`.
