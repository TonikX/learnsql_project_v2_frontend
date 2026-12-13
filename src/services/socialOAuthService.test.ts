import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setRuntimeConfig } from '@/config/runtime'
import { defaultRuntimeConfig } from '@/config/runtime.test-setup'
import { startGitHubCodeFlow, startYandexAccessTokenFlow, getGoogleAccessToken } from './socialOAuthService'

function oauthWindow() {
  const storage = new Map<string, string>()
  const location = { href: '', origin: 'https://learnsql.example' }
  vi.stubGlobal('window', {
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value) },
      removeItem: (key: string) => { storage.delete(key) },
    },
    location,
  })
  return { storage, location }
}

describe('social OAuth flows read runtime configuration', () => {
  beforeEach(() => {
    setRuntimeConfig(defaultRuntimeConfig())
  })

  it('yandex flow uses runtime client id and redirect uri', () => {
    const { storage, location } = oauthWindow()
    setRuntimeConfig(defaultRuntimeConfig({
      yandexClientId: 'runtime-yandex-id',
      yandexRedirectUri: 'https://learnsql.example/auth/callback/yandex',
    }))
    startYandexAccessTokenFlow()
    const url = new URL(location.href)
    expect(url.origin).toBe('https://oauth.yandex.ru')
    expect(url.searchParams.get('client_id')).toBe('runtime-yandex-id')
    expect(url.searchParams.get('redirect_uri')).toBe('https://learnsql.example/auth/callback/yandex')
    expect(url.searchParams.get('state')).toBeTruthy()
    expect(storage.get('learnsql_yandex_oauth_state')).toBe(url.searchParams.get('state'))
  })

  it('yandex flow falls back to the origin callback when the redirect uri is empty', () => {
    const { location } = oauthWindow()
    setRuntimeConfig(defaultRuntimeConfig({ yandexClientId: 'runtime-yandex-id' }))
    startYandexAccessTokenFlow()
    expect(new URL(location.href).searchParams.get('redirect_uri'))
      .toBe('https://learnsql.example/auth/callback/yandex')
  })

  it('github flow uses runtime client id and the origin callback', () => {
    const { storage, location } = oauthWindow()
    setRuntimeConfig(defaultRuntimeConfig({ githubClientId: 'runtime-github-id' }))
    startGitHubCodeFlow()
    const url = new URL(location.href)
    expect(url.origin).toBe('https://github.com')
    expect(url.searchParams.get('client_id')).toBe('runtime-github-id')
    expect(url.searchParams.get('redirect_uri')).toBe('https://learnsql.example/auth/callback/github')
    expect(url.searchParams.get('scope')).toBe('read:user user:email')
    expect(storage.get('learnsql_github_oauth_state')).toBe(url.searchParams.get('state'))
  })

  it('empty provider ids keep the buttons disabled without a redirect', async () => {
    const { location } = oauthWindow()
    setRuntimeConfig(defaultRuntimeConfig({
      googleClientId: '', githubClientId: '', yandexClientId: '',
    }))
    await expect(getGoogleAccessToken()).rejects.toThrow('Сервис входа временно недоступен')
    expect(() => startGitHubCodeFlow()).toThrow('Сервис входа временно недоступен')
    expect(() => startYandexAccessTokenFlow()).toThrow('Сервис входа временно недоступен')
    expect(location.href).toBe('')
  })
})
