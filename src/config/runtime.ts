// Public runtime configuration contract v1. Loaded from /runtime-config.json
// before the Vue app, API client and SDKs are created. The file is public:
// client secrets, upload tokens and any credentials are never allowed here.
// Empty provider IDs disable the corresponding button; an empty DSN disables
// error tracking; an empty backendApiUrl means the current origin.

export interface RuntimeConfig {
  version: 1
  backendApiUrl: string
  googleClientId: string
  githubClientId: string
  yandexClientId: string
  yandexRedirectUri: string
  sentryDsn: string
  sentryEnvironment: string
  sentryRelease: string
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigurationError'
  }
}

const CONTRACT_KEYS = [
  'version', 'backendApiUrl', 'googleClientId', 'githubClientId', 'yandexClientId',
  'yandexRedirectUri', 'sentryDsn', 'sentryEnvironment', 'sentryRelease',
] as const

function isHttpUrl(value: string, httpsOnly: boolean, allowPublicKey = false): boolean {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    return false
  }
  const protocol = httpsOnly ? 'https:' : null
  if (protocol ? parsed.protocol !== protocol : !['http:', 'https:'].includes(parsed.protocol)) return false
  // Sentry/DSN URLs carry the public ingest key as the URL username.
  return allowPublicKey ? !parsed.password : !parsed.username && !parsed.password
}

const URL_RULES: Partial<Record<keyof RuntimeConfig, { httpsOnly: boolean; allowPublicKey?: boolean }>> = {
  backendApiUrl: { httpsOnly: false },
  yandexRedirectUri: { httpsOnly: false },
  sentryDsn: { httpsOnly: true, allowPublicKey: true },
}

export function parseRuntimeConfig(raw: unknown): RuntimeConfig {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new ConfigurationError('Runtime configuration is not a JSON object')
  }
  const value = raw as Record<string, unknown>
  const keys = Object.keys(value)
  if (keys.length !== CONTRACT_KEYS.length || !CONTRACT_KEYS.every(key => key in value)) {
    throw new ConfigurationError('Runtime configuration keys differ from the contract')
  }
  if (value.version !== 1) {
    throw new ConfigurationError('Unsupported runtime configuration version')
  }
  for (const key of CONTRACT_KEYS) {
    if (key === 'version') continue
    const field = value[key]
    if (typeof field !== 'string') {
      throw new ConfigurationError(`Runtime configuration field ${key} must be a string`)
    }
    const rule = URL_RULES[key as keyof RuntimeConfig]
    if (rule && field && !isHttpUrl(field, rule.httpsOnly, rule.allowPublicKey)) {
      throw new ConfigurationError(`Runtime configuration field ${key} is not an allowed URL`)
    }
  }
  return value as unknown as RuntimeConfig
}

// The singleton lives on globalThis so test module resets cannot produce a
// half-configured second copy; production bootstrap sets it exactly once.
const globalKey = '__learnsqlRuntimeConfig__'
type Store = { current: RuntimeConfig | null }

function store(): Store {
  const target = globalThis as unknown as Record<string, Store | undefined>
  if (!target[globalKey]) target[globalKey] = { current: null }
  return target[globalKey] as Store
}

export function getRuntimeConfig(): RuntimeConfig {
  const config = store().current
  if (!config) {
    throw new ConfigurationError('Runtime configuration was not loaded before the application start')
  }
  return config
}

export function setRuntimeConfig(config: RuntimeConfig): void {
  store().current = config
}

export function resetRuntimeConfig(): void {
  store().current = null
}

export async function loadRuntimeConfig(fetchImpl: typeof fetch = fetch): Promise<RuntimeConfig> {
  let raw: unknown
  try {
    const response = await fetchImpl('/runtime-config.json', { cache: 'no-store' })
    if (!response.ok) throw new ConfigurationError(`Runtime configuration request failed: HTTP ${response.status}`)
    raw = await response.json()
  } catch (error) {
    if (error instanceof ConfigurationError) throw error
    throw new ConfigurationError('Runtime configuration is unavailable or not valid JSON')
  }
  const config = parseRuntimeConfig(raw)
  setRuntimeConfig(config)
  return config
}
