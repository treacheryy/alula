# Emoji picker

`alula.emoji()` returns the 1,900 or so emoji of Unicode with their names, search words and skin tones. A grid of them takes a few lines:

<Try name="emoji" type=":cat" />

Alula draws them with [Twemoji](https://github.com/jdecked/twemoji). What gets pasted is the character, so it looks the way the other program draws it.

## Skin tones

`e.tones` has the five of them, from light to dark, for the emoji that come in more than yellow:

```js
icon: e.tones?.[2] ?? e.char
```

## Your own pictures

Put them in a folder next to config.js and add them to the list:

```js
const files = await alula.files.list('emojis')

const mine = files.map((f) => ({
  title: f.name.replace(/\.\w+$/, ''),
  icon: `image:emojis/${f.name}`,
  group: 'Mine',
  run: () => alula.clipboard.image(f.path, true),
}))
```

`clipboard.image` copies the picture file. With `true` it is pasted as well.
