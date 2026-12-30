# Updates

Alula looks for a new version every six hours, and only while you are away: no key or mouse for five minutes, nothing in full screen, no timer running and the launcher closed. It downloads the new version, checks its signature and installs it. The launcher is gone for about two seconds and comes back in the background.

`alula.log` then says `Updated to` and the version. Your files aren't touched, except for `alula.d.ts`.

To stay on the version you have:

```js
general: { update: false }
```

Updates come from the [releases](https://github.com/treacheryy/alula/releases) on GitHub. A copy you built yourself and started without the installer never updates itself.
