# Picture grid

`alula.pictures` reads folders full of pictures in the background, makes a small copy of each and finds its main colours. The grid only ever shows the copies, so it stays quick with thousands of large files.

<Try name="pictures" type="@" />

The function you pass is called while pictures come in, and later when the folder changes. A folder with 700 pictures and 2.7 GB takes about 5 seconds the first time and 0.2 after that. The copies are in `%LOCALAPPDATA%\Alula\pictures`, around 30 KB each.

JPEG, PNG, WebP, BMP, GIF and TIFF always work. HEIC, AVIF and JPEG XL need their extension from the Microsoft Store.

## A picture

| Field | |
|---|---|
| `id` | `picture:` with the id is the icon |
| `path`, `size`, `at` | The file, its bytes and its last change |
| `width`, `height` | In pixels |
| `colours` | Up to six pairs of a colour, as a number, and its share of the picture. Largest first |

With `colours` you can sort or search by colour. This finds the dark ones:

```js
const light = (n) => ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255
const dark = library.list.filter((p) => light(p.colours[0][0]) < 0.2)
```

## Desktop pictures

```js
await alula.wallpaper(path, { here: true, fit: 'fill' })
```

`here` changes only the screen Alula is on. `fit` can be `fill`, `fit`, `stretch`, `center`, `tile` or `span`, and is left as it is without it.

A different one every half hour:

```js
alula.every(30 * 60_000, () => {
  const pick = library.list[Math.floor(Math.random() * library.list.length)]
  if (pick) return alula.wallpaper(pick.path)
})
```
