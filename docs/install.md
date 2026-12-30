# Install

Download `Alula_x.y.z_x64-setup.exe` from the [latest release](https://github.com/treacheryy/alula/releases/latest) and run it. It installs for your user only and doesn't ask for admin rights. Windows 10 and 11, 64-bit.

The installer isn't signed with a paid certificate, so SmartScreen may stop it. Click **More info**, then **Run anyway**.

Press Alt+Space. That is all there is at first, a search field.

## Starting and stopping

Alula starts with Windows and stays in the background. There is no tray icon. To end it, open it and type `Quit Alula`.

```js
general: { autostart: false }
```

in [config.js](./config) keeps it from starting by itself. Turning it off under Startup apps in Task Manager works too.

## Removing it

Uninstall it from Installed apps in Windows settings. Your files in `%APPDATA%\Alula` stay. So do `%LOCALAPPDATA%\Alula`, with clips and small copies of icons and pictures, and `%LOCALAPPDATA%\app.alula.launcher`, with what the browser part has saved. Delete the three folders if you want nothing left.

## Good to know

- Hidden in the background it uses about 200 MB of memory. Most of that is WebView2, the browser part of Windows it draws with.
- Plugins can run programs and read your files. Only add ones you trust.
- By itself Alula makes two kinds of requests. It asks GitHub for [new versions](./updates), and when you type something that looks like money it gets exchange rates from open.er-api.com, at most every 12 hours.
