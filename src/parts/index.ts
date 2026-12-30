import type { Component } from 'svelte'
import Actions from './Actions.svelte'
import Buttons from './Buttons.svelte'
import Glass from './Glass.svelte'
import Icon from './Icon.svelte'
import Input from './Input.svelte'
import Kind from './Kind.svelte'
import Name from './Name.svelte'
import Overview from './Overview.svelte'
import Preview from './Preview.svelte'
import Results from './Results.svelte'
import Shape from './Shape.svelte'
import Subtitle from './Subtitle.svelte'
import Tabs from './Tabs.svelte'
import Thumb from './Thumb.svelte'
import Title from './Title.svelte'
import Toast from './Toast.svelte'
import Tools from './Tools.svelte'
import Verb from './Verb.svelte'
import Views from './Views.svelte'

/** Names used in `layout`, also the CSS class of each part's root. */
export const PARTS: Record<string, Component<any>> = {
  actions: Actions,
  buttons: Buttons,
  glass: Glass,
  icon: Icon,
  input: Input,
  kind: Kind,
  name: Name,
  overview: Overview,
  preview: Preview,
  results: Results,
  shape: Shape,
  subtitle: Subtitle,
  tabs: Tabs,
  thumb: Thumb,
  title: Title,
  toast: Toast,
  tools: Tools,
  verb: Verb,
  views: Views,
}
