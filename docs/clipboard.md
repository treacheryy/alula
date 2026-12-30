# Clipboard history

Alula can keep what you copy, but doesn't until a plugin asks. This plugin does, and shows it behind `;`:

<Try name="clipboard" type=";" />

`record` starts it. Without a plugin that calls it nothing is written down. Its options:

```js
alula.clipboard.record({
  images: true,
  ocr: true,   // read the text in pictures, so it can be searched
  keep: 500,   // clips
  days: 30,
  ignore: ['KeePass.exe', 'KeePassXC.exe', '1Password.exe', 'Bitwarden.exe'],
})
```

These are the defaults. Your `ignore` list replaces the one above. Copies that a program marks as private are never kept, and most password managers mark theirs.

Clips are stored unencrypted in `%LOCALAPPDATA%\Alula\clips.db` and stay on the PC.

## A clip

| Field | |
|---|---|
| `id` | For the calls below |
| `kind` | `'text'`, `'link'`, `'color'`, `'image'` or `'files'` |
| `text` | The first 4,000 characters. Paths, one per line, for files |
| `length` | Of the whole text |
| `rich` | Has formatting |
| `width`, `height`, `ocr` | Of an image, and the text in it |
| `app`, `app_path` | Where it was copied |
| `pinned`, `at` | `at` is in milliseconds since 1970 |

`clip:` with the id is the icon for an image.

## Changing clips on the way in

```js
alula.onCopy(async (clip) => {
  if (clip.app === 'Bank') return false            // don't keep it
  if (clip.kind === 'link') return clip.text.replace(/[?&]utm_\w+=[^&#]*/g, '')
})
```

This changes the saved clip, not what is on the clipboard right now. `await clip.full()` has all of a long text.

## Win+V

```js
hotkeys: { 'Super+V': 'clipboard' }
```

takes it from Windows for as long as Alula runs.
