import { ConfigurationError, loadRuntimeConfig } from '@/config/runtime'

// The runtime configuration is fetched before the Vue app, the API client and
// any SDK are even imported. A missing or invalid /runtime-config.json stops
// the startup with a clear message instead of sending requests to a random API.
function showConfigurationError(error: unknown) {
  console.error(error instanceof ConfigurationError ? error.message : error)
  const target = document.getElementById('app')
  if (target) {
    target.textContent = 'Приложение не настроено. Обновите страницу позже или обратитесь к администратору.'
  }
}

loadRuntimeConfig()
  .then(() => import('@/start'))
  .then(({ startApp }) => startApp())
  .catch(showConfigurationError)
