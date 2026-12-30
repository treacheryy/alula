# Shortcuts and keys

`hotkeys` works in every program, `keys` only inside the launcher.

## hotkeys

```js
hotkeys: {
  'Ctrl+Alt+T': 'Terminal',
  'Ctrl+Alt+L': 'lock',
  'Ctrl+Alt+M': 'type:me@example.com',
  'Super+E': () => alula.open('D:\\Work'),
  'Alt+Space': null,
}
```

| Value | Does |
|---|---|
| `'search'`, `'files'` | Opens a source, also one from a plugin |
| `'lock'`, `'snap-left'`, `'Firefox'` | Runs a command or an app by name |
| `'file:D:\\Notes\\todo.txt'` | Opens a file |
| `'send:Ctrl+K Ctrl+C'` | Presses keys, one combination after another |
| `'type:Kind regards'` | Types text |
| `'open:https://example.com'` | Opens a link, folder or program |
| `'run:ipconfig'` | Runs a command line in a terminal |
| a function | Calls it |
| `'none'` | Blocks the shortcut |
| `null` | Gives it back to Windows |

A combination is any of `Ctrl`, `Alt`, `Shift` and `Super` with one key, such as `Super+Shift+S`, `Ctrl+Alt+Num5`, `F13` or `MediaNext`. `Super` is the Win key. One of the four by itself means a tap of it.

Shortcuts that Windows uses itself can be taken, `Super+V` for example. A few [stay with Windows](./usage#where-windows-has-the-last-word).

## Commands by name

| Name | Does |
|---|---|
| `lock`, `sleep`, `screen-off`, `restart`, `shutdown`, `signout` | What they say. From a shortcut they don't ask for a second press |
| `volume-up`, `volume-down`, `mute`, `play`, `next`, `previous` | Sound and media |
| `snap-left`, `snap-right`, `snap-top`, `snap-bottom` | Half the screen for the window in front |
| `snap-top-left`, `snap-top-right`, `snap-bottom-left`, `snap-bottom-right` | A quarter |
| `snap-first-third`, `snap-middle-third`, `snap-last-third` | A third |
| `snap-center`, `snap-maximize`, `snap-minimize` | |
| `screenshot`, `colour`, `dark-mode`, `empty-bin` | Snipping tool, colour picker, light or dark Windows, recycle bin |
| `password`, `uuid` | Pastes a new one |
| `edit`, `css`, `log`, `config`, `inspect`, `rescan`, `quit` | For Alula itself |

Any other result works by its title, and commands from plugins by title or `id`.

## keys

```js
keys: {
  'Ctrl+J': 'down',
  'Ctrl+K': 'up',
  'Ctrl+1': 'files',
  'Ctrl+M': 'mute',
  'Ctrl+G': ({ item, query }) => alula.open(`https://www.google.com/search?q=${encodeURIComponent(item?.title ?? query)}`),
  'Ctrl+,': null,
}
```

They take the same names as above, and these:

`up`, `down`, `left`, `right`, `pageUp`, `pageDown`, `run`, `nextAction`, `previousAction`, `nextTab`, `previousTab`, `back`, `close`

A function gets the selected item, what is typed and the source that is open.
