import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useChatSocket } from './useChatSocket'

const refresh = vi.hoisted(() => vi.fn())
vi.mock('@/stores/authStore', () => ({ useAuthStore: () => ({ refreshAccessToken: refresh }) }))
vi.mock('@/config/backend', () => ({ backendUrl: 'https://example.test' }))

const sockets: Socket[] = []
class Socket {
    static OPEN = 1
    readyState = 1
    send = vi.fn()
    close = vi.fn()
    onopen = vi.fn()
    onerror = vi.fn()
    onmessage = vi.fn()
    onclose = vi.fn()
    constructor(public url: string) { sockets.push(this) }
}

beforeEach(() => {
    vi.useFakeTimers()
    sockets.length = 0
    vi.stubGlobal('WebSocket', Socket)
    vi.stubGlobal('window', {
        setTimeout, clearTimeout, location: { origin: 'https://example.test' },
        localStorage: { getItem: () => 'token' },
    })
})
afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

it('cannot reopen the previous room after a late refresh', async () => {
    let finish!: (token: object) => void
    refresh.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    const onNewMessage = vi.fn()
    const chat = useChatSocket({ onNewMessage })
    void chat.connect(1)
    sockets[0]!.onopen()
    sockets[0]!.onclose({ code: 4401 })
    void chat.connect(2)
    sockets[1]!.onopen()
    finish({ access: 'fresh' })
    await vi.advanceTimersByTimeAsync(10000)
    sockets[0]!.onerror()
    sockets[0]!.onmessage({ data: JSON.stringify({ command: 'new_message' }) })
    expect(onNewMessage).not.toHaveBeenCalled()
    expect(sockets).toHaveLength(2)
    expect(chat.sendMessage(1, 'wrong')).toBe(false)
    expect(chat.sendMessage(2, 'right')).toBe(true)
    expect(sockets[0]!.send).not.toHaveBeenCalled()
    expect(sockets[1]!.send).toHaveBeenCalledTimes(1)
})

it('recovers after four failures and cancels pending retries on disconnect', async () => {
    const chat = useChatSocket()
    void chat.connect(1)
    for (const delay of [1, 2, 4, 8]) {
        sockets.at(-1)!.onclose({ code: 1006 })
        await vi.advanceTimersByTimeAsync(delay * 1000)
    }
    expect(sockets).toHaveLength(5)
    sockets[4]!.onopen()
    expect(chat.isConnected.value).toBe(true)
    sockets[4]!.onclose({ code: 1006 })
    chat.disconnect()
    await vi.advanceTimersByTimeAsync(60000)
    expect(sockets).toHaveLength(5)
})
