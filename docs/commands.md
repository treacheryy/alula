# Commands

A plugin is any `.js` file in the `plugins` folder. It runs when Alula starts and each time you save something, with the `alula` object ready to use.

The smallest thing it can add is a command:

<Try name="commits" type="recent" />

In the browser `git` always answers the same. On your PC it runs for real.

## What run can return

| Return | Result |
|---|---|
| nothing | The launcher closes |
| a string | Shown as a message |
| a list of items | Opens as a list, which can lead to more lists |
| `{ title, html }` or `{ title, mount }` | Opens as a page you draw |

It can be `async`. If it throws, the error is shown with its file and line.

## Actions

`run` is enough for one action. For more, use `actions`:

```js
alula.command({
  title: 'Empty downloads',
  icon: 'symbol:delete',
  actions: [
    { label: 'Empty', confirm: 'Press again to delete', run: () => alula.exec('cmd', ['/c', 'del', '/q', 'D:\\Downloads\\*']) },
    { label: 'Look inside', key: 'Ctrl+O', run: () => alula.open('D:\\Downloads') },
  ],
})
```

The first one is Enter, Tab walks through the rest. `confirm` asks for a second press, `stay` keeps the launcher open, and `symbol` picks an icon for layouts that show actions as symbols.

## Icons

An `icon` is one of

- an emoji
- `symbol:code`, with a name from [symbols.json](https://github.com/treacheryy/alula/blob/main/src/ui/symbols.json) or one [you added](./look#symbols)
- `file:C:\path`, the icon Windows gives that file
- `image:C:\path`, a picture. Relative paths start in the config folder
- the address of an image, or a `#colour`

## Pages

`mount` gets an empty element and can put anything in it. What it returns runs when the page closes.

<Try name="stopwatch" type="stop" />

Inside HTML, `<alula-icon icon="file:C:\a.txt" size="20">` draws any icon and `<alula-text>` draws text with the emoji the launcher uses.

A page keeps the keys of its own fields. Escape goes back, and so does `alula.back()`.

## Shortcuts for it

```js
alula.hotkey('Ctrl+Alt+G', () => alula.run('Recent commits'))
```

or by name in `hotkeys`. If you plan to rename it, give it an `id` and use that.
