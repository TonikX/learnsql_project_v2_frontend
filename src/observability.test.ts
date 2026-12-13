import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@sentry/vue', () => ({ init: vi.fn(), captureEvent: vi.fn() }))
import * as Sentry from '@sentry/vue'
import { initErrorTracking, reportApiFailure, sanitizeEvent } from './observability'
import { setRuntimeConfig } from '@/config/runtime'
import { defaultRuntimeConfig } from '@/config/runtime.test-setup'

function enableTracking() {
  setRuntimeConfig(defaultRuntimeConfig({
    sentryDsn: 'https://public@errors.example.invalid/1',
    sentryEnvironment: 'production',
    sentryRelease: 'learnsql-frontend@test-sha',
  }))
}

describe('optional error reporting', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setRuntimeConfig(defaultRuntimeConfig())
  })
  it('does not initialize without a runtime DSN', () => {
    initErrorTracking({} as never)
    expect(Sentry.init).not.toHaveBeenCalled()
  })
  it('initializes with runtime environment and release', () => {
    enableTracking()
    initErrorTracking({} as never)
    expect(Sentry.init).toHaveBeenCalledWith(expect.objectContaining({
      dsn: 'https://public@errors.example.invalid/1',
      environment: 'production',
      release: 'learnsql-frontend@test-sha',
    }))
  })
  it('removes user data and arbitrary exception messages', () => {
    const result = sanitizeEvent({ type: undefined, request: { url: '?token=private' }, extra: { sql: 'private' },
      user: { email: 'private' }, breadcrumbs: [{ message: 'private' }],
      exception: { values: [{ type: 'TypeError', value: 'private', stacktrace: {
        frames: [{ filename: 'https://example.com/main.js?token=private', lineno: 4 }] } }] } })
    expect(JSON.stringify(result)).not.toContain('private')
    expect(result?.exception?.values?.[0]?.stacktrace?.frames?.[0]?.lineno).toBe(4)
  })
  it('reports unexpected HTTP status only when the runtime DSN is enabled', () => {
    reportApiFailure(503)
    expect(Sentry.captureEvent).not.toHaveBeenCalled()
    enableTracking()
    reportApiFailure(401)
    reportApiFailure(400)
    expect(Sentry.captureEvent).not.toHaveBeenCalled()
    reportApiFailure(503)
    expect(Sentry.captureEvent).toHaveBeenCalledTimes(1)
  })
  it('preserves unhandled classification without mechanism data', () => {
    const result = sanitizeEvent({ type: undefined, exception: { values: [{
      type: 'Error', mechanism: { type: 'generic', handled: false, data: { secret: 'private' } },
    }] } })
    expect(result?.exception?.values?.[0]?.mechanism?.handled).toBe(false)
    expect(JSON.stringify(result)).not.toContain('private')
  })
  it('keeps only safe source map identifiers', () => {
    const result = sanitizeEvent({ type: undefined, debug_meta: { images: [{
      type: 'sourcemap', debug_id: 'bb61ce01-b975-48c1-a1e8-ab03b1bdb350',
      code_file: 'https://example.com/assets/main.js?token=private#private',
    }] } })
    expect(result?.debug_meta?.images?.[0]?.debug_id).toBe('bb61ce01-b975-48c1-a1e8-ab03b1bdb350')
    expect(JSON.stringify(result)).not.toContain('private')
  })
})
