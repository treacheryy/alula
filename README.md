# Alula

A launcher for Windows that you set up in code. It opens apps, files and windows, does sums, runs commands and searches the web.

**[Documentation, with a launcher you can try in the browser](https://treacheryy.github.io/alula/)**

![Alula with the results for "fi"](docs/public/launcher.jpg)

There is no settings window and nothing to pick from. You get a search field on Alt+Space and a folder of text files. The rest is yours to write: shortcuts, looks, layout, animations and whole new lists.

## Install

Download the setup from the [latest release](https://github.com/treacheryy/alula/releases/latest) and run it. It installs for your user and needs no admin rights. It isn't signed with a paid certificate, so SmartScreen may want a click on **More info** and **Run anyway**.

Alula starts with Windows and [updates itself](https://treacheryy.github.io/alula/updates) while you are away. Both can be turned off.

## Setting it up

Ctrl+, in the launcher opens `%APPDATA%\Alula`. `config.js` has the settings:

```js
export default {
  look: { width: 640, accent: '#c8401f' },
  pins: ['Terminal', 'Notepad'],

  hotkeys: {
    'Ctrl+Alt+T': 'Terminal',
    'Ctrl+Alt+L': 'lock',
    'Ctrl+Alt+M': 'type:me@example.com',
  },
}
```

`style.css` takes plain CSS. Every file in `plugins` can add commands, or a list of its own. This one shows a folder of notes behind `!`:

```js
alula.source('notes', {
  name: 'Notes',
  prefix: '!',
  button: true,
  items: async (text) => {
    const files = await alula.files.list('~/Notes')
    return files
      .filter((f) => alula.match(text, f.name))
      .map((f) => ({
        title: f.name,
        icon: 'symbol:draft',
        preview: async (el) => (el.textContent = await alula.files.read(f.path)),
        run: () => alula.open(f.path),
      }))
  },
})
```

![The notes, with a preview of the selected one](docs/public/notes.jpg)

Saving a file applies it. A mistake is shown with its file and line, and the last config that worked stays in use. Editors with TypeScript support complete and check all of it.

The docs have more to start from, such as a [clipboard history](https://treacheryy.github.io/alula/clipboard), an [emoji picker](https://treacheryy.github.io/alula/emoji) and a [picture grid](https://treacheryy.github.io/alula/pictures).

## Before you install

- In the background it uses about 200 MB of memory. Most of that is WebView2, the browser part of Windows it draws with.
- Plugins can run programs and read your files. Only add ones you trust.
- It makes two kinds of requests by itself: to GitHub for new versions, and to open.er-api.com for exchange rates when you type something that looks like money.

## Building

With Node 22.12, Rust 1.95 and the Visual Studio C++ build tools, or newer:

```
npm install
npm run dist
```

The [building page](https://treacheryy.github.io/alula/building) has the other scripts and where things are.

## Credits

[Twemoji](https://github.com/jdecked/twemoji) 17 (CC BY 4.0), Geologica (SIL OFL 1.1) and Material Symbols (Apache 2.0). The sample photos are from StockSnap and the WordPress Photo Directory, the sample app icons from Simple Icons, all CC0.

The alula is the small feather on a bird's thumb that it lifts to take off.

[MIT](LICENSE). Licences of everything it is built from are in [THIRD-PARTY.txt](THIRD-PARTY.txt).
