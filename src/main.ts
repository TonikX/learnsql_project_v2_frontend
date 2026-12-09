import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import './assets/styles/main.scss'
import { useThemeStore } from '@/stores/themeStore'
import { initErrorTracking } from '@/observability'

const app = createApp(App)
initErrorTracking(app)
const pinia = createPinia()

app.use(pinia)

const themeStore = useThemeStore()
themeStore.initThemeMode()

app.use(router)

app.mount('#app')
