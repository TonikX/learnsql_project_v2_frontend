const sessionKey = 'auth_session_id'

export function getSessionId(): string | null {
    return typeof window === 'undefined' ? null : window.localStorage.getItem(sessionKey)
}

export function startSession(): string {
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
    if (typeof window !== 'undefined') window.localStorage.setItem(sessionKey, id)
    return id
}

export function ensureSessionId(): string {
    return getSessionId() ?? startSession()
}

export function endSession() {
    if (typeof window !== 'undefined') window.localStorage.removeItem(sessionKey)
}
