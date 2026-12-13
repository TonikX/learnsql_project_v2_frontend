import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios, { AxiosError, type AxiosAdapter } from 'axios'
import { IDBFactory } from 'fake-indexeddb'
import { defaultRuntimeConfig } from '@/config/runtime.test-setup'
import { setRuntimeConfig } from '@/config/runtime'

const store = vi.hoisted(() => ({ setTokens: vi.fn(), logout: vi.fn() }))
vi.mock('@/stores/authStore', () => ({ useAuthStore: () => store }))

describe('Django JWT session', () => {
    let tokens: Map<string, string>
    let serverAccess: string
    let serverRefresh: string
    let refreshes: number
    let refreshStarted: boolean
    let refreshGate: Promise<void> | undefined
    const originalAdapter = axios.defaults.adapter

    beforeEach(() => {
        vi.resetModules()
        vi.clearAllMocks()
        // The config singleton lives on globalThis, so reset it per test.
        setRuntimeConfig(defaultRuntimeConfig())
        vi.stubGlobal('indexedDB', new IDBFactory())
        vi.stubGlobal('navigator', {})
        tokens = new Map([['access_token', 'expired'], ['refresh_token', 'refresh-0']])
        vi.stubGlobal('window', {
            localStorage: {
                getItem: (key: string) => tokens.get(key) ?? null,
                setItem: (key: string, value: string) => tokens.set(key, value),
                removeItem: (key: string) => tokens.delete(key),
            },
            location: { origin: 'https://test.learnsql.local', pathname: '/courses/my', assign: vi.fn() },
            setTimeout: globalThis.setTimeout,
            clearTimeout: globalThis.clearTimeout,
        })
        store.setTokens.mockImplementation((value) => {
            tokens.set('access_token', value.access)
            if (value.refresh) tokens.set('refresh_token', value.refresh)
        })
        serverAccess = 'access-0'
        serverRefresh = 'refresh-0'
        refreshes = 0
        refreshStarted = false
        refreshGate = undefined
        // Model the backend's ROTATE_REFRESH_TOKENS + BLACKLIST_AFTER_ROTATION.
        const adapter: AxiosAdapter = async (config) => {
            if (config.url === '/api/token/refresh/') {
                refreshStarted = true
                await refreshGate
                const submitted = JSON.parse(config.data).refresh
                if (submitted !== serverRefresh) {
                    throw new AxiosError('blacklisted refresh', 'ERR_BAD_REQUEST', config, undefined,
                        { status: 401, data: {}, statusText: '', headers: {}, config })
                }
                refreshes++
                await new Promise(resolve => setTimeout(resolve, 5))
                serverAccess = `access-${refreshes}`
                serverRefresh = `refresh-${refreshes}`
                return { status: 200, data: { access: serverAccess, refresh: serverRefresh }, statusText: '', headers: {}, config }
            }
            if (config.url === '/api/token/' || config.headers.Authorization !== `Bearer ${serverAccess}`) {
                throw new AxiosError('expired access', 'ERR_BAD_REQUEST', config, undefined,
                    { status: 401, data: {}, statusText: '', headers: {}, config })
            }
            return { status: 200, data: { id: 1 }, statusText: '', headers: {}, config }
        }
        axios.defaults.adapter = adapter
    })

    afterEach(() => {
        axios.defaults.adapter = originalAdapter
        vi.unstubAllGlobals()
        vi.unstubAllEnvs()
    })

    it('keeps the rotated refresh token and survives two access expirations', async () => {
        const { default: client } = await import('./client')
        await client.get('/api/users/me/')
        expect(tokens.get('refresh_token')).toBe('refresh-1')
        serverAccess = 'expired-again'
        await expect(client.get('/api/users/me/')).resolves.toMatchObject({ status: 200 })
        expect(tokens.get('refresh_token')).toBe('refresh-2')
        expect(store.logout).not.toHaveBeenCalled()
    })

    it('refreshes only once for concurrent failed API calls', async () => {
        const { default: client } = await import('./client')
        await Promise.all([client.get('/api/users/me/'), client.get('/api/courses/')])
        expect(refreshes).toBe(1)
        expect(store.setTokens).toHaveBeenCalledWith({ access: 'access-1', refresh: 'refresh-1' }, false)
    })

    it('does not refresh or redirect for invalid login credentials', async () => {
        const { default: client } = await import('./client')
        await expect(client.post('/api/token/', { username: 'student', password: 'invalid' })).rejects.toBeDefined()
        expect(refreshes).toBe(0)
        expect(store.logout).not.toHaveBeenCalled()
    })

    it('uses the frontend origin when no backend URL is configured', async () => {
        const { default: client } = await import('./client')
        expect(client.defaults.baseURL).toBe('https://test.learnsql.local')
    })

    it('shares refresh between HTTP and an explicit chat reconnect', async () => {
        const module = await import('./client')
        const refreshSession = (module as unknown as { refreshSession?: () => Promise<unknown> }).refreshSession
        expect(refreshSession).toBeTypeOf('function')
        await Promise.all([module.default.get('/api/users/me/'), refreshSession!()])
        expect(refreshes).toBe(1)
    })

    it('clears the session and redirects when the refresh token is rejected', async () => {
        tokens.set('refresh_token', 'revoked-refresh')
        const { default: client } = await import('./client')
        await expect(client.get('/api/users/me/')).rejects.toBeDefined()
        expect(store.logout).toHaveBeenCalledOnce()
        expect(window.location.assign).toHaveBeenCalledWith(expect.stringContaining('/login?redirect='))
    })

    it('honors an explicit backend URL and removes its trailing slash', async () => {
        const { setRuntimeConfig } = await import('@/config/runtime')
        setRuntimeConfig(defaultRuntimeConfig({ backendApiUrl: 'https://api.learnsql.local/' }))
        const { default: client } = await import('./client')
        expect(client.defaults.baseURL).toBe('https://api.learnsql.local')
    })

    it('connects chat with wss on the same origin as the HTTPS frontend', async () => {
        let socketUrl = ''
        class FakeSocket {
            onopen?: () => void
            readyState = 1
            static OPEN = 1
            constructor(url: string) {
                socketUrl = url
                queueMicrotask(() => this.onopen?.())
            }
            close() {}
        }
        vi.stubGlobal('WebSocket', FakeSocket)
        const { useChatSocket } = await import('@/composables/useChatSocket')
        const chat = useChatSocket()
        await expect(chat.connect(7)).resolves.toBe(true)
        expect(socketUrl).toBe('wss://test.learnsql.local/ws/chat/7/?token=expired')
        chat.disconnect()
    })

    it('does not restore a logged-out session after a late refresh success', async () => {
        let release!: () => void
        refreshGate = new Promise(resolve => { release = resolve })
        const { default: client } = await import('./client')
        const pending = client.get('/api/users/me/').catch(error => error)
        await vi.waitFor(() => expect(refreshStarted).toBe(true))
        tokens.clear()
        release()
        expect(await pending).toBeInstanceOf(Error)
        expect(tokens.has('access_token')).toBe(false)
        expect(store.logout).not.toHaveBeenCalled()
    })

    it('does not clear a newly logged-in account after an old refresh fails', async () => {
        tokens.set('refresh_token', 'revoked-refresh')
        let release!: () => void
        refreshGate = new Promise(resolve => { release = resolve })
        const { default: client } = await import('./client')
        const pending = client.get('/api/users/me/').catch(error => error)
        await vi.waitFor(() => expect(refreshStarted).toBe(true))
        tokens.set('auth_session_id', 'account-B')
        tokens.set('access_token', 'access-B')
        tokens.set('refresh_token', 'refresh-B')
        release()
        expect(await pending).toBeInstanceOf(Error)
        expect(tokens.get('access_token')).toBe('access-B')
        expect(store.logout).not.toHaveBeenCalled()
    })

    it('coordinates refresh between two tabs sharing storage', async () => {
        let tail = Promise.resolve<unknown>(undefined)
        vi.stubGlobal('navigator', { locks: { request: (_name: string, callback: () => Promise<unknown>) => {
            const result = tail.then(callback)
            tail = result.catch(() => undefined)
            return result
        } } })
        const firstTab = await import('./client')
        vi.resetModules()
        const secondTab = await import('./client')
        await Promise.all([firstTab.refreshSession(), secondTab.refreshSession()])
        expect(refreshes).toBe(1)
        expect(tokens.get('refresh_token')).toBe('refresh-1')
    })

    it('coordinates two HTTP tabs without the HTTPS-only Web Locks API', async () => {
        const firstTab = await import('./client')
        vi.resetModules()
        const secondTab = await import('./client')
        await Promise.all([firstTab.refreshSession(), secondTab.refreshSession()])
        expect(refreshes).toBe(1)
    })
})
