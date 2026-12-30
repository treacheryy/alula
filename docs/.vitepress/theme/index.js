import '@fontsource-variable/geologica/shrp.css'
import DefaultTheme from 'vitepress/theme-without-fonts'
import Home from './Home.vue'
import Try from './Try.vue'
import './style.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('Home', Home)
    app.component('Try', Try)
  },
}
