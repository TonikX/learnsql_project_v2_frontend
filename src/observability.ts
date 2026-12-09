import type { App } from 'vue'
import * as Sentry from '@sentry/vue'
import type { ErrorEvent } from '@sentry/vue'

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
  const dsn = import.meta.env.VITE_SENTRY_DSN
  if (!dsn) return
  Sentry.init({
    app, dsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || 'development',
    release: import.meta.env.VITE_SENTRY_RELEASE || undefined,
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
  if (!import.meta.env.VITE_SENTRY_DSN || !status || status < 500) return
  // Never pass AxiosError/config/response: they retain credentials and SQL.
  Sentry.captureEvent({ message: 'API request failed', level: 'error', tags: { api_status: status } })
}
