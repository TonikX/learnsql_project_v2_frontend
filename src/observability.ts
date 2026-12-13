import type { App } from 'vue'
import * as Sentry from '@sentry/vue'
import type { ErrorEvent } from '@sentry/vue'
import { getRuntimeConfig } from '@/config/runtime'

function trackingDsn(): string {
  try {
    return getRuntimeConfig().sentryDsn
  } catch {
    // Telemetry must never break the application, even before bootstrap.
    return ''
  }
}

export function sanitizeEvent(event: ErrorEvent): ErrorEvent | null {
  try {
    const status = String(event.tags?.api_status ?? '')
    return {
      type: undefined,
      event_id: event.event_id,
      timestamp: event.timestamp,
      level: event.level,
      platform: event.platform,
      release: event.release,
      environment: event.environment,
      message: event.exception ? undefined : 'API request failed',
      tags: /^5\d\d$/.test(status) ? { api_status: status } : undefined,
      debug_meta: { images: event.debug_meta?.images?.flatMap(image =>
        image.type === 'sourcemap' && /^[0-9a-f-]{36}$/i.test(image.debug_id)
          ? [{ type: 'sourcemap' as const, debug_id: image.debug_id,
              code_file: image.code_file.split(/[?#]/)[0] ?? '' }] : []) },
      exception: event.exception ? {
        values: event.exception.values?.map(error => ({
          type: /^[\w.]{1,100}$/.test(error.type ?? '') ? error.type : 'Error',
          value: '[redacted]',
          mechanism: typeof error.mechanism?.handled === 'boolean'
            ? { type: 'generic', handled: error.mechanism.handled } : undefined,
          stacktrace: { frames: error.stacktrace?.frames?.map(frame => ({
            filename: frame.filename?.split(/[?#]/)[0],
            function: frame.function,
            lineno: frame.lineno,
            colno: frame.colno,
            in_app: frame.in_app,
          })) },
        })),
      } : undefined,
    }
  } catch {
    return null
  }
}

export function initErrorTracking(app: App): void {
  const config = getRuntimeConfig()
  if (!config.sentryDsn) return
  Sentry.init({
    app,
    dsn: config.sentryDsn,
    environment: config.sentryEnvironment || 'development',
    release: config.sentryRelease || undefined,
    dataCollection: {
      userInfo: false, cookies: false, httpHeaders: false, httpBodies: [],
      urlQueryParams: false, stackFrameVariables: false, frameContextLines: 0,
      databaseQueryData: false, queues: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false }, mcp: { inputs: false, outputs: false },
    },
    attachProps: false,
    tracesSampleRate: 0,
    beforeSend: sanitizeEvent,
    beforeBreadcrumb: () => null,
  })
}

export function reportApiFailure(status: number | undefined): void {
  if (!trackingDsn() || !status || status < 500) return
  // Never pass AxiosError/config/response: they retain credentials and SQL.
  Sentry.captureEvent({ message: 'API request failed', level: 'error', tags: { api_status: status } })
}
