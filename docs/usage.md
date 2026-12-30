# Usage

## Keys

| Key | Does |
|---|---|
| Alt+Space | Open or close |
| Enter | Run |
| Tab | Next action |
| Ctrl+Tab | Next tab, in lists that have them |
| Ctrl+, | Edit config.js |

`hotkeys` in config.js changes the first one, `keys` the rest.

Windows never gives up Ctrl+Alt+Del and Win+L. While a window that runs as administrator is in front, such as Task Manager, shortcuts taken from Windows go to Windows. The tap of the Win key works there too, Alula opens over Start. Start itself is still on Ctrl+Esc.

## What you can type

| Type | Get |
|---|---|
| `spot` | Apps, commands, open windows, Windows settings pages, files |
| `12 inches in cm`, `20 USD to EUR`, `sqrt(2)` | The answer |
| `#7cc0f5` or `rgb(124, 192, 245)` | The colour in other formats |
| `timer 12m tea` | A timer |
| `time in tokyo` | The time there |
| `gh tauri` | A web search. The keywords are in config.js |
| `kill notepad` | Running programs you can end |
| `left half`, `maximise` | The last window moves there |

A character in front limits the search to one source: `/` commands, `>` apps, `~` files, `=` calculator, `$` a command line, `?` the web.

## Modules

```js
modules: ['clipboard', 'emoji', 'wallpapers'],
```

| Module | Open with | Prefix |
|---|---|---|
| `clipboard` | Alt+Shift+V, Ctrl+2 | `;` |
| `emoji` | Alt+Shift+E, Ctrl+3 | `:` |
| `wallpapers` | Alt+Shift+W, Ctrl+4 | `@` |

A module that isn't listed has no shortcut, button or command, and nothing of it runs. Copies aren't recorded without `clipboard`.

### Clipboard

Keeps text, formatted text, links, colours, images and files. Text inside images is read with the Windows OCR engine.

Shift+Enter pastes a clip as plain text, Ctrl+D pins it, Ctrl+E edits it. `clipboard.ignore` lists programs whose copies are skipped.

### Emoji

Searched by name. Enter pastes, Shift+Enter copies. Pictures in `%APPDATA%\Alula\emojis` are listed first.

### Wallpapers

Shows every picture in `Documents\Wallpapers` and the folders in it. `wallpapers.folders` names other ones. Enter sets the selected one on all screens, Ctrl+Enter only on the screen Alula is on, and Shift+Enter keeps the picker open so you can try a few.

Words after the `@` narrow it down, and all of them have to fit:

| Type | Get |
|---|---|
| `blue`, `dark green` | By colour. The colour buttons type these for you |
| `#5a96dc`, `navy` | Close to any colour |
| `dark`, `light`, `vivid`, `pastel`, `mono` | By look |
| `4k`, `2k`, `hd`, `wide`, `portrait`, `landscape` | By size and shape |
| `forest` | By file or folder name |
| `-red` | Without it |

They are sorted by colour, from red to pink, then brown, black, grey and white. The tabs sort by date, brightness, name, size or at random instead. Ctrl+S on a picture finds others in its colour.

Each picture is read once, in the background, to make a small copy and find its main colours. After that the originals aren't touched until you set one. The copies are in `%LOCALAPPDATA%\Alula\walls` and take about 30 KB each.

JPEG, PNG, WebP, BMP, GIF and TIFF always work. HEIC, AVIF and JPEG XL need their extension from the Microsoft Store.

## Files

Everything lives in `%APPDATA%\Alula`:

```
config.js        settings, applied when you save
style.css        your CSS
plugins/         more .js and .css files
emojis/          your own png, gif, jpg or webp emoji
alula.log        errors since the last start
alula.d.ts       types, so an editor completes and checks config.js
jsconfig.json    tells VS Code about them
```

`general: { autostart: false }` in config.js stops Alula from starting with Windows.
