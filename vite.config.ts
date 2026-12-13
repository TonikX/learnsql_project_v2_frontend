import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.BACKEND_PROXY_TARGET || 'http://127.0.0.1:8000'
  return {
    // Source maps are a build-time choice, independent of the environment DSN.
    build: { sourcemap: env.BUILD_SOURCE_MAPS === 'true' ? 'hidden' : false },
    plugins: [vue(), vueDevTools()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        '/api': { target, changeOrigin: false },
        '/chat/': { target, changeOrigin: false },
        '/ws': { target, changeOrigin: false, ws: true },
        '/media': { target, changeOrigin: false },
      },
    },
  }
})
