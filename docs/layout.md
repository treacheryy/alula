# Layout

The window is a tree of names. A name with its own entry in `layout` is a group, any other name is a part. `window` is the root. `row` and `cell` are drawn once for each result.

This one moves the search field to the bottom and puts a clock next to it:

<Try name="clock" type="si" />

The default is

```js
layout: {
  window: ['panel'],
  panel: ['glass', 'bar', 'tabs', 'content', 'foot', 'toast'],
  bar: ['input', 'views'],
  content: ['results', 'preview'],
  foot: ['name', 'actions'],
  row: ['icon', 'title', 'subtitle', 'kind'],
  cell: ['icon'],
}
```

You only write the groups you change. New names become new groups, so you can wrap parts in as many boxes as your CSS needs.

## Parts

| Part | Is |
|---|---|
| `input` | The search field |
| `views` | Sources as text, with their prefix |
| `buttons` | Sources as symbols |
| `tabs` | The tabs of a source, and what it draws next to them |
| `results` | The list or grid |
| `preview` | What the selected item draws next to the list |
| `overview` | Your open windows as small pictures, five in a row |
| `name` | In a grid, the title of the selected cell |
| `actions` | What you can do with it |
| `toast` | Messages |
| `glass` | The blurred screen behind the launcher, with `look.glass` above 0 |

In rows and cells:

| Part | Is |
|---|---|
| `icon` | The icon |
| `thumb` | The icon as a picture that fills the cell |
| `title`, `subtitle`, `kind` | Its texts |
| `verb` | What Enter does |
| `tools` | The actions as small buttons |

## Your own parts

`alula.part(name, draw)` gets an element to fill. Return a function to clean up. In a row or a cell the second argument is the item.

```js
alula.part('size', (el, item) => {
  el.textContent = item.id.startsWith('app:') ? 'app' : ''
})
```

The name of a built-in part replaces that part.

## One source only

`'panel:files'` is used in place of `panel` while files are open, and `'cell:pictures'` in place of `cell` for a source called `pictures`. A plugin can bring these itself with [layout](./sources#its-own-layout).

## Where it opens

```js
look: {
  place: 'center',     // upper, top, or [across, down] from 0 to 1
  monitor: 'primary',  // cursor, active, or a number from 1
}
```

`[1, 0]` is the top right corner of the screen, `[0, 1]` the bottom left.
