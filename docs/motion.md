# Motion

There are six moments: `open`, `close`, `list` for rows that come in, `view` for a change of source, `select` for the bar behind the row, and `press`. Each has a duration, a curve and any number of tracks.

<Try name="motion" type="fi" />

Click next to the launcher to close it, and again to open it.

## Tracks

A track moves one property between its resting value and `away`, the value while the launcher is out of sight.

| `prop` | Does |
|---|---|
| `opacity`, `x`, `y`, `scale`, `rotate`, `tilt`, `blur` | What the name says |
| `wipe` | Uncovers from the top edge |
| `split` | Opens from the middle line |
| `iris` | Opens as a circle from the search field |
| `liquid` | Pulls the panel out of a drop, in `open` and `close` |
| `gather` | Starts every row under the search field, in `list` |

`start` and `span` say when a track begins and how long it takes, as fractions of the duration. `stagger` is the delay between rows in milliseconds. `wipe`, `split` and `iris` all cut the panel, so only the last of them counts.

## Curves

A curve can be

- a name: `Linear`, `Soft`, `Quick`, `Ease in`, `Ease in and out`, `Overshoot`, `Pull back`, `Spring`, `Wobble`, `Bounce`
- CSS: `cubic-bezier(.2, 0, 0, 1)` or `linear(0, .4, 1)`
- `spring(stiffness, damping, mass)`. Without a `duration` the spring decides how long it takes
- a function from 0..1 to 0..1
- a graph with as many points as you like

```js
alula.curve('Stairs', (t) => Math.floor(t * 5) / 5)

alula.curve('Hop', {
  kind: 'bezier',
  knots: [
    { x: 0, y: 0, ix: 0, iy: 0, ox: 0.2, oy: 0 },
    { x: 0.6, y: 1.1, ix: 0.4, iy: 1.1, ox: 0.75, oy: 1.1 },
    { x: 1, y: 1, ix: 0.85, iy: 1, ox: 1, oy: 1 },
  ],
})
```

`x, y` is the point, `ix, iy` the handle before it and `ox, oy` the one after. Both names can be used as a `curve` from then on.

## Doing it yourself

`run` takes over a moment. It gets the element and returns the animation, so Alula can wait for it before it hides the window:

```js
alula.motion('close', {
  run: (el) => el.animate([{}, { transform: 'translateY(40px) skewX(8deg)', opacity: 0 }], 180),
})
```

## Slower, faster, off

`motion: { speed: 2 }` plays everything twice as fast and `0` turns it off. If animations are switched off in Windows, Alula has none either. `respectSystem: false` ignores that.
