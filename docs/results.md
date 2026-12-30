# Changing results

Three calls reach into the lists Alula makes itself.

## Adding to the search

```js
alula.provider(async (query) => {
  if (!/^\w+-\d+$/.test(query)) return []
  return [{ title: `Open ticket ${query}`, icon: 'symbol:label', run: () => alula.open(`https://tracker.example.com/${query}`) }]
})
```

It runs on every key press, so return early when the text isn't for you.

## Changing a list

`alula.results` gets every list just before it is drawn and returns the one to draw. Drop items, sort them, rename them, or give them more actions. This one puts apps first, under a name:

<Try name="results" type="fi" />

More actions for every app:

```js
alula.results((items) =>
  items.map((i) =>
    i.kind === 'App'
      ? { ...i, actions: [...i.actions, { label: 'Search the web', run: () => alula.open(`https://www.google.com/search?q=${i.title}`) }] }
      : i,
  ),
)
```

## Changing the order

```js
alula.score((item, query, score) => (item.kind === 'Command' ? score * 0.8 : score))
```

runs earlier, for each item that could match. An exact match is 100, one at the start of a word about 75, and 0 drops the item. [limits](./options#limits) sets how many get through.
