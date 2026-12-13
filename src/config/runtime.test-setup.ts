// Vitest-wide default runtime configuration. Unit tests that assert specific
// values override it via setRuntimeConfig from '@/config/runtime'.
import { setRuntimeConfig, type RuntimeConfig } from '@/config/runtime'

export function defaultRuntimeConfig(overrides: Partial<RuntimeConfig> = {}): RuntimeConfig {
  return {
    version: 1,
    backendApiUrl: '',
    googleClientId: 'test-google-id',
    githubClientId: 'test-github-id',
    yandexClientId: 'test-yandex-id',
    yandexRedirectUri: '',
    sentryDsn: '',
    sentryEnvironment: 'test',
    sentryRelease: '',
    ...overrides,
  }
}

setRuntimeConfig(defaultRuntimeConfig())
