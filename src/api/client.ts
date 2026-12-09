import { BadRequestError, ConnectionError, NotFoundError, ServerError, extractApiErrorMessage } from '@/errors/network'
import axios, { AxiosError, type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { backendUrl } from '@/config/backend'
import type { AccessTokenResponse } from '@/types/userTypes'
import { ensureSessionId, getSessionId } from './session'
import { withRefreshLock } from './refreshLock'
import { reportApiFailure } from '@/observability'

const apiUrl = backendUrl
const accessStorageKey = 'access_token'
const refreshStorageKey = 'refresh_token'

type RetriableRequestConfig = InternalAxiosRequestConfig & {
    _retry?: boolean
    _sessionId?: string | null
}

const publicEndpoints = new Set([
    '/api/token/',
    '/api/token/refresh/',
    '/api/token/verify/',
    '/api/register/',
    '/api/social_auth_v2/token/',
    '/api/social_auth_v2/code/',
    '/api/student-groups/',
    '/api/student-groups/get_choise_values/',
])

function isPublicEndpoint(url?: string): boolean {
    if (!url) return false

    try {
        const path = url.startsWith('http')
            ? new URL(url).pathname
            : (url.split('?')[0] ?? '')

        return publicEndpoints.has(path)
    } catch {
        return false
    }
}

const apiClient: AxiosInstance = axios.create({
    baseURL: apiUrl,
    timeout: 15000,
})

const refreshClient: AxiosInstance = axios.create({
    baseURL: apiUrl,
    timeout: 15000,
})

const refreshPromises = new Map<string, Promise<AccessTokenResponse>>()
class SessionChangedError extends Error {}

function getStoredToken(key: string): string | null {
    if (typeof window === 'undefined') return null
    return window.localStorage.getItem(key)
}

async function applySessionTokens(id: string, tokens?: AccessTokenResponse) {
    const { useAuthStore } = await import('@/stores/authStore')
    if (getSessionId() !== id) throw new SessionChangedError('Session changed during refresh')
    const current = {
        access: tokens?.access ?? getStoredToken(accessStorageKey)!,
        refresh: tokens?.refresh ?? getStoredToken(refreshStorageKey)!,
    }
    if (!current.access || !current.refresh) throw new SessionChangedError('Session ended')
    useAuthStore().setTokens(current, false)
    return current
}

async function logoutAfterRefreshFailure(session: string | null) {
    const { useAuthStore } = await import('@/stores/authStore')
    if (getSessionId() !== session) return
    useAuthStore().logout()

    if (typeof window === 'undefined') return

    const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`
    const redirect = currentPath && currentPath !== '/login'
        ? `?redirect=${encodeURIComponent(currentPath)}`
        : ''

    window.location.assign(`/login${redirect}`)
}

export async function refreshSession(): Promise<AccessTokenResponse> {
    const refresh = getStoredToken(refreshStorageKey)
    if (!refresh) throw new Error('Missing refresh token')
    const id = ensureSessionId()
    const existing = refreshPromises.get(id)
    if (existing) return existing
    const execute = async () => {
        if (getSessionId() !== id) throw new SessionChangedError('Session changed')
        // Another tab may already have rotated while we waited for its lock.
        if (getStoredToken(refreshStorageKey) !== refresh) return applySessionTokens(id)
        try {
            const response = await refreshClient.post<AccessTokenResponse>('/api/token/refresh/', { refresh })
            if (getSessionId() !== id) throw new SessionChangedError('Session changed')
            if (getStoredToken(refreshStorageKey) !== refresh) return applySessionTokens(id)
            return applySessionTokens(id, response.data)
        } catch (error) {
            if (getSessionId() !== id) throw new SessionChangedError('Session changed')
            if (getStoredToken(refreshStorageKey) !== refresh) return applySessionTokens(id)
            throw error
        }
    }
    const promise = withRefreshLock(execute).finally(() => refreshPromises.delete(id))
    refreshPromises.set(id, promise)
    return promise
}

apiClient.interceptors.request.use(
    (config: RetriableRequestConfig) => {
        const token = getStoredToken(accessStorageKey)

        if (token && !isPublicEndpoint(config.url)) {
            config.headers.Authorization = `Bearer ${token}`
            config._sessionId = ensureSessionId()
        }

        return config
    },
    (error: AxiosError) => Promise.reject(error),
)

apiClient.interceptors.response.use(
    (response: AxiosResponse) => response,
    async (error: AxiosError) => {
        reportApiFailure(error.response?.status)
        const isNetworkError =
            !error.response ||
            error.code === 'ERR_NETWORK' ||
            error.message === 'Network Error'

        if (isNetworkError) {
            return Promise.reject(new ConnectionError('Сервис временно недоступен. Попробуйте позже'))
        }

        const originalRequest = error.config as RetriableRequestConfig | undefined
        const shouldRefresh =
            error.response?.status === 401 &&
            originalRequest &&
            !originalRequest._retry &&
            !isPublicEndpoint(originalRequest.url)

        if (shouldRefresh) {
            originalRequest._retry = true
            const session = originalRequest._sessionId ?? null
            if (session !== getSessionId()) return Promise.reject(new SessionChangedError('Session changed'))

            try {
                const tokens = await refreshSession()
                if (session !== getSessionId()) throw new SessionChangedError('Session changed')
                originalRequest.headers.Authorization = `Bearer ${tokens.access}`
                return apiClient(originalRequest)
            } catch (refreshError) {
                if (!(refreshError instanceof SessionChangedError) && session === getSessionId()) {
                    await logoutAfterRefreshFailure(session)
                }
                return Promise.reject(refreshError)
            }
        }

        const responseMessage = extractApiErrorMessage(error, 'Не удалось выполнить запрос')

        switch (error.response?.status) {
        case 400:
            return Promise.reject(new BadRequestError(responseMessage))
        case 404:
            return Promise.reject(new NotFoundError(responseMessage))
        case 500:
            return Promise.reject(new ServerError(responseMessage))
        default:
            return Promise.reject(error)
        }
    },
)

export default apiClient
