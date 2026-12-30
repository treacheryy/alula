import { mount } from 'svelte'
import './app.css'
import './ui/elements.ts'
import Launcher from './views/Launcher.svelte'

document.addEventListener('contextmenu', (e) => {
  if (!(e.target as Element).closest('input, textarea')) e.preventDefault()
})

mount(Launcher, { target: document.getElementById('app')! })
