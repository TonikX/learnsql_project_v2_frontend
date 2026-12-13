import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import './assets/styles/main.scss'
import { useThemeStore } from '@/stores/themeStore'
import { initErrorTracking } from '@/observability'

// Reached only after the public runtime configuration has loaded and been
// validated, so every consumer below observes a verified config object.
export function startApp() {
  const app = createApp(App)
  initErrorTracking(app)
  const pinia = createPinia()

  app.use(pinia)

  const themeStore = useThemeStore()
  themeStore.initThemeMode()

  app.use(router)

  app.mount('#app')
}
