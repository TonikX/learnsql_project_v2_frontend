import { afterEach, describe, expect, it, vi } from 'vitest'
import apiClient from '@/api/client'
import { runPractice } from './textbookService'

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

describe('Практика в учебнике', () => {
    afterEach(() => {
        vi.useRealTimers()
        vi.resetAllMocks()
    })

    it('ждёт готовности результата и сохраняет расхождение на втором наборе', async () => {
        vi.useFakeTimers()
        const signal = new AbortController().signal
        const data = { second: true, error: 'Другая строка', actual: { columns: ['n'], rows: [[1]] } }
        vi.mocked(apiClient.post).mockResolvedValue({ data: { ticket: 'a:b' } })
        vi.mocked(apiClient.get).mockResolvedValueOnce({ status: 202 }).mockResolvedValueOnce({ status: 200, data })
        const result = runPractice(10, 'SELECT 1', true, signal)
        await vi.runAllTimersAsync()
        expect(await result).toEqual(data)
        expect(apiClient.post).toHaveBeenCalledWith('/api/course-22/practice/', {
            topic: 10, sql: 'SELECT 1', grade: true,
        }, { signal })
        expect(apiClient.get).toHaveBeenCalledWith('/api/course-22/practice/a%3Ab/', { signal })
    })

    it('прекращает опрос при уходе с урока', async () => {
        vi.useFakeTimers()
        const controller = new AbortController()
        vi.mocked(apiClient.post).mockResolvedValue({ data: { ticket: 'a' } })
        const result = runPractice(1, 'SELECT 1', false, controller.signal)
        await vi.advanceTimersByTimeAsync(100)
        controller.abort()
        await vi.runAllTimersAsync()
        await result
        expect(apiClient.get).not.toHaveBeenCalled()
    })
})
