import { computed, ref, shallowRef } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { backendUrl } from '@/config/backend'
import type { WebSocketIncomingMessage, WebSocketOutgoingMessage } from '@/types/chatTypes'

type ChatSocketStatus = 'idle' | 'connecting' | 'connected' | 'closed' | 'error'

interface ChatSocketOptions {
    onConnected?: (roomId: number | string) => void
    onForbidden?: () => void
    onNewMessage?: (payload: WebSocketIncomingMessage) => void | Promise<void>
    onError?: (message: string) => void
}

const accessStorageKey = 'access_token'
const normalCloseCode = 1000
const unauthorizedCloseCode = 4401
const forbiddenCloseCode = 4403
const connectTimeoutMs = 6000

function buildSocketUrl(roomId: number | string, token: string): string {
    const baseUrl = new URL(backendUrl, window.location.origin)
    baseUrl.protocol = baseUrl.protocol === 'https:' ? 'wss:' : 'ws:'
    baseUrl.pathname = `/ws/chat/${roomId}/`
    baseUrl.search = `token=${encodeURIComponent(token)}`
    return baseUrl.toString()
}

function getStoredAccessToken(): string | null {
    if (typeof window === 'undefined') return null
    return window.localStorage.getItem(accessStorageKey)
}

function isSameRoomId(first: number | string | null, second: number | string | null) {
    return first !== null && second !== null && String(first) === String(second)
}

export function useChatSocket(options: ChatSocketOptions = {}) {
    const socket = shallowRef<WebSocket | null>(null)
    let generation = 0
    const status = ref<ChatSocketStatus>('idle')
    const error = ref<string | null>(null)
    const activeRoomId = ref<number | string | null>(null)
    const reconnectAttempts = ref(0)
    const didRefreshForCurrentRoom = ref(false)

    const isConnected = computed(() => status.value === 'connected')

    function closeSocket(code = normalCloseCode) {
        generation++
        if (socket.value) {
            socket.value.close(code)
            socket.value = null
        }

        if (code === normalCloseCode) {
            status.value = 'closed'
        }
    }

    async function connect(roomId: number | string) {
        closeSocket()
        activeRoomId.value = roomId
        reconnectAttempts.value = 0
        didRefreshForCurrentRoom.value = false
        return openSocket(roomId)
    }

    function isSocketOpenForRoom(roomId: number | string) {
        return isSameRoomId(activeRoomId.value, roomId) &&
            socket.value?.readyState === WebSocket.OPEN &&
            status.value === 'connected'
    }

    async function ensureConnected(roomId: number | string) {
        if (isSocketOpenForRoom(roomId)) return true
        return connect(roomId)
    }

    async function openSocket(roomId: number | string): Promise<boolean> {
        const current = generation
        const token = getStoredAccessToken()

        if (!token) {
            status.value = 'error'
            error.value = 'Сессия истекла, войдите снова'
            options.onError?.(error.value)
            return false
        }

        status.value = 'connecting'
        error.value = null

        const nextSocket = new WebSocket(buildSocketUrl(roomId, token))
        socket.value = nextSocket

        return new Promise((resolve) => {
            let isSettled = false
            const connectTimeout = window.setTimeout(() => {
                if (socket.value === nextSocket) {
                    status.value = 'error'
                    error.value = 'Не удалось подключиться к чату'
                    options.onError?.(error.value)
                    nextSocket.close()
                }
                settle(false)
            }, connectTimeoutMs)

            function settle(result: boolean) {
                if (isSettled) return
                isSettled = true
                window.clearTimeout(connectTimeout)
                resolve(result)
            }

            nextSocket.onopen = () => {
                if (socket.value !== nextSocket) return settle(false)
                status.value = 'connected'
                error.value = null
                reconnectAttempts.value = 0
                settle(true)
                options.onConnected?.(roomId)
            }

            nextSocket.onmessage = (event) => {
                if (socket.value !== nextSocket) return
                const payload = parseSocketMessage(event.data)
                if (!payload) return

                if (payload.command === 'new_message') {
                    void options.onNewMessage?.(payload)
                    return
                }

                if (payload.command === 'error') {
                    error.value = payload.error ?? 'Не удалось отправить сообщение'
                    options.onError?.(error.value)
                }
            }

            nextSocket.onerror = () => {
                if (socket.value !== nextSocket) return settle(false)
                status.value = 'error'
                error.value = 'Не удалось подключиться к чату'
                options.onError?.(error.value)
                settle(false)
            }

            nextSocket.onclose = (event) => {
                const isCurrentSocket = socket.value === nextSocket
                if (isCurrentSocket) socket.value = null

                if (event.code === normalCloseCode) {
                    if (isCurrentSocket) status.value = 'closed'
                    settle(false)
                    return
                }

                if (!isCurrentSocket) {
                    settle(false)
                    return
                }

                status.value = 'closed'
                settle(false)
                void handleUnexpectedClose(roomId, event.code, current)
            }
        })
    }

    async function handleUnexpectedClose(roomId: number | string, code: number, current: number) {
        if (code === forbiddenCloseCode) {
            options.onForbidden?.()
            status.value = 'error'
            error.value = 'Нет доступа к этому чату'
            options.onError?.(error.value)
            return false
        }

        if (code === unauthorizedCloseCode) {
            const refreshed = await refreshTokenOnce(current)
            if (generation !== current) return
            if (refreshed) {
                return openSocket(roomId)
            }

            status.value = 'error'
            error.value = 'Сессия истекла, войдите снова'
            options.onError?.(error.value)
            return false
        }

        error.value = 'Восстанавливаем соединение с чатом'
        options.onError?.(error.value)
        const delay = Math.min(30, 2 ** reconnectAttempts.value++)
        window.setTimeout(() => {
            if (generation === current) void openSocket(roomId)
        }, delay * 1000)
    }

    async function refreshTokenOnce(current: number): Promise<boolean> {
        if (didRefreshForCurrentRoom.value) return false
        didRefreshForCurrentRoom.value = true

        try {
            const token = await useAuthStore().refreshAccessToken()
            return !!token?.access
        } catch {
            if (generation === current) useAuthStore().logout()
            return false
        }
    }

    function sendMessage(roomId: number | string, content: string): boolean {
        if (!socket.value || !isSocketOpenForRoom(roomId)) {
            error.value = 'Чат ещё подключается'
            options.onError?.(error.value)
            return false
        }

        const payload: WebSocketOutgoingMessage = {
            command: 'new_message',
            message: content,
        }

        socket.value.send(JSON.stringify(payload))
        return true
    }

    function disconnect() {
        activeRoomId.value = null
        closeSocket()
    }

    return {
        status,
        error,
        isConnected,
        connect,
        ensureConnected,
        disconnect,
        sendMessage,
    }
}

function parseSocketMessage(value: string): WebSocketIncomingMessage | null {
    try {
        return JSON.parse(value) as WebSocketIncomingMessage
    } catch {
        return null
    }
}
