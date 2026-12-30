# The config folder

Everything is in `%APPDATA%\Alula`. Press Ctrl+, in the launcher to open it.

```
config.js        settings
style.css        your CSS
plugins/         more .js and .css files
alula.log        errors since the last start
alula.d.ts       types, rewritten by every version
jsconfig.json    tells the editor about them
```

It opens in VS Code, VSCodium or Cursor, or in Notepad if you have none of them. `general.editor` picks another program. Editors with TypeScript support complete the options and underline the ones that don't exist.

## config.js

It exports an object with the settings you want to change. This is a complete file:

```js
/// <reference path="./alula.d.ts" />

/** @type {Alula.Config} */
export default {
  look: { theme: 'ink', width: 640 },
  pins: ['Terminal', 'file:D:\\Notes\\todo.txt'],
}
```

It's a JavaScript module, so it can compute things and use everything in the [API](./api). [Options](./options) lists all settings.

## Saving

Saving any of the files reloads all of them within a moment. The launcher can stay open while you work on it:

```js
general: { hideOnBlur: false }
```

## When something is wrong

An error is shown with its file and line, in the launcher or as a notification if it's closed. A misspelt option or an unknown theme is reported by name. All of it goes to `alula.log` too, and `alula.log('text')` writes there from your own code.

If `config.js` can't run, the last version that did stays in use, so a typo never takes your shortcuts away.

The command `Inspect the launcher` opens the browser devtools on it. That's the quickest way to try CSS and to see which class is where.

## Which setting wins

The first of these that has it:

1. `alula.set()` called while Alula runs
2. `config.js`
3. plugins
4. the [style](./look#styles)
5. the defaults

So a plugin can bring a shortcut, and your config.js can still move or remove it.
