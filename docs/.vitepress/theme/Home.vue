<script setup>
import { withBase } from 'vitepress'

const version = __VERSION__
const download = `https://github.com/treacheryy/alula/releases/latest`
const facts = [
  ['Search', 'Apps, open windows, files, Windows settings and your own commands from one field. Sums, units, currencies, timers and colours too.', '/usage', 'What you can type'],
  ['Shortcuts', 'Bind any key in every program, including the ones Windows keeps for itself. A shortcut can open a list, press other keys, type text or run a function.', '/shortcuts', 'Shortcuts and keys'],
  ['Interface', 'The window is a tree of named parts. Reorder them, drop them, replace one with your own, and style all of it with plain CSS.', '/layout', 'Layout'],
  ['Plugins', 'A .js file in the plugins folder. It can add commands and whole lists with previews, grids and tabs. The clipboard, picture folders and any program on the PC are a call away.', '/sources', 'Write one'],
  ['Motion', 'Opening, closing and every row in between take springs, Bézier graphs, CSS easings or a function you wrote.', '/motion', 'Motion'],
  ['Updates', 'New versions install while you are away from the keyboard. One line turns that off.', '/updates', 'How it works'],
]
</script>

<template>
  <div class="home">
    <header>
      <h1>A launcher for Windows that you set up in code</h1>
      <div class="get">
        <a class="button" :href="download">Download {{ version }}</a>
        <a :href="withBase('/install')">Read the docs</a>
      </div>
    </header>

    <Try name="home" type="fi" wide />
    <p class="under">This is Alula itself, running in your browser with made-up apps and files. Edit one of the three files, or click the launcher and type.</p>

    <section>
      <h2>There is no settings window</h2>
      <p>
        Alula reads one folder, <code>%APPDATA%\Alula</code>. <code>config.js</code> holds the settings, <code>style.css</code> the looks, and everything in
        <code>plugins</code> is loaded with them. Saving a file applies it. If you make a mistake you get the file and the line, and the last version that worked stays in use.
      </p>
      <p>It starts out nearly empty: a search field, black on white, on Alt+Space.</p>
    </section>

    <dl>
      <div v-for="[name, text, to, link] in facts" :key="name">
        <dt>{{ name }}</dt>
        <dd>
          {{ text }} <a :href="withBase(to)">{{ link }}</a>
        </dd>
      </div>
    </dl>

    <footer>
      <p>The alula is the small feather on a bird's thumb that it lifts to take off.</p>
      <p>
        <a href="https://github.com/treacheryy/alula">Source on GitHub</a>, MIT licence. Photos from StockSnap and the WordPress Photo Directory, CC0.
      </p>
    </footer>
  </div>
</template>
