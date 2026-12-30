# Building Alula

You need Node 22.12, Rust 1.95 and the Visual Studio C++ build tools, or newer.

```powershell
git clone https://github.com/treacheryy/alula
cd alula
npm install
npm run dist
```

The installer ends up in `src-tauri/target/release/bundle/nsis`. The emoji art is downloaded during the first build.

| | |
|---|---|
| `npm run app` | The app with live reload |
| `npm run dev` | The interface in a browser, with made-up apps and files |
| `npm run docs` | This site. Run `npm install` in `docs` first |
| `npm run check` | Types |
| `npm test` | Unit tests |
| `npm run licenses` | Rewrites THIRD-PARTY.txt after a dependency changes |

Set `ALULA_HOME` to another folder to try things next to an installed copy. Settings and data go there, and nothing is added to Startup.

## Where things are

| Folder | |
|---|---|
| `src` | The interface, in Svelte |
| `src/lib/scripts.svelte.ts` | What `alula` does in a script |
| `src/parts` | The parts of the [layout](./layout) |
| `src/styles/square` | The default style |
| `src-tauri/src` | The native side, in Rust |
| `src-tauri/starter` | The files a new config folder starts with |
| `docs` | This site. `docs/examples` has the ones you can edit on it |
