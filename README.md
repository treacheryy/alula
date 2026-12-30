<h1><img src="src-tauri/icons/icon.png" width="32" alt=""> Alula</h1>

A launcher for Windows 11 that you set up in code. There is no settings window. You save `config.js` and the launcher changes.

![Typing in config.js recolours the open launcher and changes its style](docs/demo.webp)

Alt+Space opens it. It starts apps, finds files, switches windows, does sums and searches the web. Clipboard history, an emoji picker and a wallpaper picker come as modules, off until you list them.

Everything you see can be moved, restyled, animated differently or taken out. Shortcuts can replace the ones Windows uses, Win+V and the Win key included.

## Install

Download `Alula_x.y.z_x64-setup.exe` from [Releases](../../releases) and run it. It installs for your user, needs no admin rights and starts with Windows.

The installer isn't signed, so SmartScreen may stop it. Click **More info**, then **Run anyway**.

There is no tray icon. To end it, type `Quit Alula` in the launcher.

## Setting it up

Press Ctrl+, in the launcher to open `%APPDATA%\Alula` in your editor.

```js
export default {
  style: 'material',
  look: { place: 'center', theme: 'wallpaper' },
  modules: ['clipboard', 'emoji'],

  hotkeys: {
    Super: 'search',              // a tap of the Win key
    'Super+V': 'clipboard',       // in place of the Windows one
    'Super+Q': 'send:Alt+F4',
    'Ctrl+Alt+M': 'type:me@example.com',
  },

  motion: { feel: 'Liquid', moments: { select: { curve: 'spring(420, 20)' } } },
}
```

The same file can hold your own commands. This one lists the last commits of a project and copies the hash of the one you pick:

```js
alula.command({
  title: 'Recent commits',
  icon: 'symbol:code',
  run: async () => {
    const { stdout } = await alula.exec('git', ['log', '--format=%h %s', '-20'], 'C:\\code\\site')
    return stdout.trim().split('\n').map((line) => ({
      title: line,
      run: () => alula.copy(line.split(' ')[0]),
    }))
  },
})
```

`style.css` takes plain CSS, and `plugins` is for more files of either kind. Editors with TypeScript support complete and check all of it. If you save a mistake, you get the file and line, and the last working config stays in use.

![The launcher in eight colour themes](docs/themes.png)

These are the built-in themes: paper, heron, flamingo, goldfinch, ink, kingfisher, lapwing and jay. A theme of your own is four values. `wallpaper` takes the colours from your desktop.

## Modules

### Clipboard

![Clipboard history with a preview of the selected clip](docs/clipboard.png)

Text, links, colours, images and files. Screenshots can be found by the text in them. Copies that a program marks as private are skipped, and most password managers mark theirs.

### Emoji

![Emoji picker](docs/emoji.png)

Twemoji, symbols and kaomoji, plus any pictures you put in the `emojis` folder.

### Wallpapers

![Wallpaper picker sorted by colour](docs/wallpapers.png)

Every picture in `Documents\Wallpapers`, sorted by colour. Type `blue`, `dark green`, `#5a96dc`, `4k` or `-red` to narrow it down. A folder with 700 pictures and 2.7 GB takes about 5 seconds the first time and 0.2 after that.

You can write a module of your own with `alula.source`.

## Documentation

- [Usage](docs/usage.md) has the keys, what you can type and more on the three modules.
- [Scripting](docs/scripting.md) covers shortcuts, layout, styles, commands, sources and animation.
- [examples/config.js](examples/config.js) lists the options with their defaults.

## Before you install

- Hidden in the background, Alula uses about 200 MB of memory. Most of that is WebView2, the browser part of Windows it draws with.
- Clips are stored unencrypted in `%LOCALAPPDATA%\Alula\clips.db`. They never leave the PC.
- Plugins can run programs and read your clipboard. Only add ones you trust.
- The one request Alula makes by itself is for exchange rates, to open.er-api.com, when you type something that looks like money. At most once every 12 hours.

## Building

You need Node 22.12, Rust 1.95 and the Visual Studio C++ build tools, or newer.

```
npm install
npm run dist
```

The installer ends up in `src-tauri/target/release/bundle/nsis`. The emoji art is downloaded during the first build.

| | |
|---|---|
| `npm run app` | The app with live reload |
| `npm run dev` | The interface in a browser, with sample data |
| `npm run check` | Types |
| `npm test` | Unit tests |
| `npm run licenses` | Rewrites THIRD-PARTY.txt after a dependency changes |

Set `ALULA_HOME` to another folder to test next to an installed copy.

## Credits

- Emoji art from [Twemoji](https://github.com/jdecked/twemoji) 17, CC BY 4.0
- Geologica and Google Sans Flex, SIL OFL 1.1, and Material Symbols, Apache 2.0
- Material 3 shape outlines from [rounded-polygon-qmljs](https://github.com/end-4/rounded-polygon-qmljs), Apache 2.0
- The material style follows the launcher in [end-4's Hyprland dotfiles](https://github.com/end-4/dots-hyprland). None of its code is used here.

The alula is the small feather on a bird's thumb that it lifts to take off.

[MIT](LICENSE). Licenses of everything it is built from are in [THIRD-PARTY.txt](THIRD-PARTY.txt).
