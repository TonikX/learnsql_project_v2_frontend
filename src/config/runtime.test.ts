import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ConfigurationError,
  getRuntimeConfig,
  loadRuntimeConfig,
  parseRuntimeConfig,
  resetRuntimeConfig,
  setRuntimeConfig,
} from './runtime'

function validConfig() {
  return {
    version: 1,
    backendApiUrl: '',
    googleClientId: 'google-id',
    githubClientId: 'github-id',
    yandexClientId: 'yandex-id',
    yandexRedirectUri: 'https://learnsql.example/auth/callback/yandex',
    sentryDsn: 'https://public@errors.example.invalid/1',
    sentryEnvironment: 'production',
    sentryRelease: 'learnsql-frontend@' + 'a'.repeat(40),
  }
}

function fetchReturning(status: number, body: unknown): typeof fetch {
  return vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (typeof body === 'string') throw new SyntaxError('Unexpected token')
      return body
    },
  }) as Response)
}

describe('runtime configuration contract', () => {
  beforeEach(() => { resetRuntimeConfig() })

  it('accepts a complete public configuration', () => {
    const config = parseRuntimeConfig(validConfig())
    expect(config).toEqual(validConfig())
  })

  it('rejects unknown and missing keys and unsupported versions', () => {
    expect(() => parseRuntimeConfig({ ...validConfig(), clientSecret: 'private' }))
      .toThrow(ConfigurationError)
    const { googleClientId: _removed, ...missing } = validConfig()
    expect(() => parseRuntimeConfig(missing)).toThrow(ConfigurationError)
    for (const version of [2, '1', 0]) {
      expect(() => parseRuntimeConfig({ ...validConfig(), version })).toThrow(ConfigurationError)
    }
  })

  it('rejects non-string values and non-object documents', () => {
    expect(() => parseRuntimeConfig({ ...validConfig(), googleClientId: 42 })).toThrow(ConfigurationError)
    for (const raw of [null, 42, 'config', []]) {
      expect(() => parseRuntimeConfig(raw)).toThrow(ConfigurationError)
    }
  })

  it('validates URL fields without executing anything', () => {
    for (const [field, bad] of [
      ['backendApiUrl', 'javascript:alert(1)'],
      ['backendApiUrl', 'not a url'],
      ['yandexRedirectUri', 'javascript:alert(1)'],
      ['sentryDsn', 'http://insecure.example/1'],
    ] as const) {
      expect(() => parseRuntimeConfig({ ...validConfig(), [field]: bad }), field).toThrow(ConfigurationError)
    }
  })

  it('treats an empty backend URL as the current origin and allows empty providers', () => {
    const config = parseRuntimeConfig({
      ...validConfig(),
      backendApiUrl: '',
      googleClientId: '',
      githubClientId: '',
      yandexClientId: '',
      yandexRedirectUri: '',
      sentryDsn: '',
    })
    expect(config.backendApiUrl).toBe('')
    expect(config.googleClientId).toBe('')
  })

  it('requires an explicit load before any consumer reads the config', () => {
    expect(() => getRuntimeConfig()).toThrow(ConfigurationError)
    const config = parseRuntimeConfig(validConfig())
    setRuntimeConfig(config)
    expect(getRuntimeConfig()).toEqual(config)
  })

  it('loads and validates the configuration before the application starts', async () => {
    const fetcher = fetchReturning(200, validConfig())
    const config = await loadRuntimeConfig(fetcher)
    expect(config).toEqual(validConfig())
    expect(getRuntimeConfig()).toEqual(config)
    expect(fetcher).toHaveBeenCalledWith('/runtime-config.json', { cache: 'no-store' })
  })

  it('fails closed when the file is missing, broken or invalid', async () => {
    await expect(loadRuntimeConfig(fetchReturning(404, 'not found'))).rejects.toThrow(ConfigurationError)
    await expect(loadRuntimeConfig(fetchReturning(200, '{broken'))).rejects.toThrow(ConfigurationError)
    await expect(loadRuntimeConfig(fetchReturning(200, { version: 2 }))).rejects.toThrow(ConfigurationError)
    await expect(loadRuntimeConfig(vi.fn(async () => { throw new TypeError('Network error') }) as unknown as typeof fetch))
      .rejects.toThrow(ConfigurationError)
    expect(() => getRuntimeConfig()).toThrow(ConfigurationError)
  })
})
