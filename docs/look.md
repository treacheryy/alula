# Look

`look` in config.js has the common settings. CSS does the rest.

## Themes

`paper` is black on white and `ink` white on black. Left alone, Alula follows the light or dark mode of Windows. Give it your own colours:

<Try name="theme" type="file" />

`theme` takes a name, a pair of names for light and dark Windows, or the colours themselves. `'wallpaper'` builds a theme from the desktop picture.

## CSS

Each [part and group](./layout) has its name as its class, so `.panel` is the frame, `.bar` the top with the field, `.row` a result and `.title` its text. The bar behind the selected row is `.mark`.

<Try name="round" type="fi" />

`style.css` comes after everything else, so plain selectors are enough and `!important` isn't needed. `alula.css('...')` does the same from a script.

These variables follow the theme:

| Variable | Is |
|---|---|
| `--bg`, `--text`, `--accent`, `--on-accent` | The theme. `--on-accent` is black or white, whichever is easier to read |
| `--dim` | Quiet text |
| `--line` | Thin lines |
| `--raise`, `--lift` | Two steps of a light fill, for hover and buttons |
| `--font`, `--mono` | Fonts |
| `--width`, `--max` | Width of the launcher and the most height for results |
| `--time-view`, `--ease-view`, `--time-select`, `--ease-select` | Duration and curve of these two [moments](./motion), for transitions of your own |

There is also a full set of Material colour roles made from the accent: `--surface-low`, `--surface`, `--surface-high`, `--surface-highest`, `--on-surface`, `--on-surface-variant`, `--outline`, `--outline-variant`, `--primary`, `--on-primary`, `--primary-container`, `--on-primary-container`, `--secondary`, `--secondary-container`, `--on-secondary-container`, `--tertiary`, `--inverse-surface` and `--inverse-on-surface`. `look.palette` picks how they are made.

`[data-source='files']` on `.window` tells which source is open.

## Styles

A style is settings and CSS under one name. Handy if you switch between looks, or want to give one to someone else as a single file.

```js
// plugins/thin.js
alula.style('thin', {
  extends: 'square',
  config: {
    look: { width: 560, sizes: { row: 32, icon: 18 } },
    layout: { content: ['results'] },
  },
  css: '.panel { border-width: 2px; }',
})
```

```js
// config.js
export default { style: 'thin' }
```

`square` is the one Alula comes with. Leave out `extends` to start from nothing.

## Symbols

Alula draws its icons with a handful of [Material symbols](https://fonts.google.com/icons). To add one, download its SVG and copy the path:

```js
alula.symbol('anchor', 'M480-80q-73-9-145-39t-130.5-74...')
```

After that `symbol:anchor` works wherever an icon does.
