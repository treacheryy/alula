// Alula is set up here. Saving this file applies it. Mistakes are listed in alula.log.
// Commented lines show the default. alula.d.ts describes every option.

/** @type {Alula.Config} */
export default {
  style: 'square', // or 'material'

  modules: [], // 'clipboard', 'emoji', 'wallpapers'

  look: {
    // theme: ['paper', 'ink'],    for light and dark Windows, or one of: paper ink jay kingfisher
    //                             flamingo lapwing heron goldfinch wallpaper
    // accent: '#2f5987',
    // font: 'Segoe UI',
    // width: 720,
    // scale: 1,
    // place: 'upper',             upper, center, top, or [across, down] from 0 to 1
    // monitor: 'cursor',          cursor, active, primary, or a number
    // glass: 0,                   0 is solid, 100 is mostly blurred background
  },

  // Shortcuts that work everywhere, also ones Windows uses itself. They can lead to
  //   a place       'search', 'clipboard', 'emoji', 'wallpapers', 'files'
  //   a command     'lock', 'mute', 'screenshot', 'snap-left', or any app by its name
  //   keys          'send:Ctrl+Shift+Escape'
  //   text          'type:Kind regards'
  //   a link        'open:https://example.com'
  //   code          () => alula.exec('git', ['pull'], 'D:\\Work')
  //   nothing       'none' blocks the shortcut, null gives it back to Windows
  hotkeys: {
    // 'Alt+Space': 'search',
    // Super: 'search',            a tap of the Win key
    //
    // With their modules on:
    // 'Alt+Shift+V': 'clipboard',
    // 'Alt+Shift+E': 'emoji',
    // 'Alt+Shift+W': 'wallpapers',
  },

  // Keys inside the launcher. A command, a place, a name, or code that gets the selected item.
  keys: {
    // 'Ctrl+J': 'down',
    // 'Ctrl+K': 'up',
    // 'Ctrl+P': ({ item }) => alula.log(item),
  },

  // Typing one of these first looks in that place only.
  prefixes: {
    // actions: '/',
    // apps: '>',
    // files: '~',
    // calc: '=',
    // shell: '$',
    // web: '?',
    // clipboard: ';',
    // emoji: ':',
    // wallpapers: '@',
  },

  // What the plain search covers, and what is listed before you type.
  // search: ['calc', 'windows', 'apps', 'actions', 'snippets', 'links', 'files', 'web'],
  // home: ['timers', 'pins', 'recent', 'windows'],

  // Any result by its title.
  // pins: ['Spotify', 'file:D:\\Notes\\todo.txt'],
  // hidden: ['Sign out'],
  // aliases: { 'Visual Studio Code': 'vs' },

  motion: {
    // feel: 'Plain',              Liquid Expressive Spring Bounce Elastic Unfold Swing Shutter Fade None
    // speed: 1,
    // moments: { select: { curve: 'spring(420, 20)' } },
  },

  files: {
    // on: true,
    // roots: ['D:\\Work'],        empty means your user folder
  },

  // Type the key, a space and your search.
  links: [
    { key: 'g', name: 'Google', url: 'https://www.google.com/search?q=%s' },
    { key: 'd', name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s' },
    { key: 'yt', name: 'YouTube', url: 'https://www.youtube.com/results?search_query=%s' },
    { key: 'gh', name: 'GitHub', url: 'https://github.com/search?q=%s' },
    { key: 'w', name: 'Wikipedia', url: 'https://en.wikipedia.org/w/index.php?search=%s' },
  ],

  // {date}, {time}, {clipboard} and {uuid} are filled in when you paste.
  snippets: [{ key: 'today', name: "Today's date", text: '{date}' }],

  // Options of the modules.
  clipboard: {
    // on: true,                   false stops recording
    // images: true,
    // ocr: true,                  find screenshots by the text in them
    // keep: 500,
    // days: 30,
    // ignore: ['KeePass.exe', 'KeePassXC.exe', '1Password.exe', 'Bitwarden.exe'],
  },
  wallpapers: {
    // folders: ['~/Documents/Wallpapers'],
    // columns: 4,
    // rows: 3,
    // width: 960,
    // sort: 'colour',             newest, brightness, name, size, shuffle
    // fit: 'fill',                fit, stretch, center, tile, span, or keep what Windows has
  },

  general: {
    // autostart: true,
    // hideOnBlur: true,
    // editor: '',                 for "Edit config.js", empty finds VS Code or Notepad
    // shell: 'powershell',        or pwsh, cmd
  },
}
