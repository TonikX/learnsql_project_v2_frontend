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
        const result = runPractice(10, 'SELECT 1', true, signal, { topic: 4 })
        await vi.runAllTimersAsync()
        expect(await result).toEqual(data)
        expect(apiClient.post).toHaveBeenCalledWith('/api/lesson-exercises/', {
            exercise_id: 10, topic: 4, sql: 'SELECT 1', grade: true,
        }, { signal })
        expect(apiClient.get).toHaveBeenCalledWith('/api/lesson-exercises/a%3Ab/', { signal })
    })

    it('передаёт курс и идентификатор урока отдельно от номера упражнения', async () => {
        vi.useFakeTimers()
        const signal = new AbortController().signal
        vi.mocked(apiClient.post).mockResolvedValue({ data: { ticket: 'lesson' } })
        vi.mocked(apiClient.get).mockResolvedValue({ status: 200, data: { actual: { rows: [] } } })
        const result = runPractice(2, 'SELECT 1', false, signal, { course_id: 7, lesson_id: 42 })
        await vi.runAllTimersAsync()
        await result
        expect(apiClient.post).toHaveBeenCalledWith('/api/lesson-exercises/', {
            exercise_id: 2, course_id: 7, lesson_id: 42, sql: 'SELECT 1', grade: false,
        }, { signal })
    })

    it('прекращает опрос при уходе с урока', async () => {
        vi.useFakeTimers()
        const controller = new AbortController()
        vi.mocked(apiClient.post).mockResolvedValue({ data: { ticket: 'a' } })
        const result = runPractice(1, 'SELECT 1', false, controller.signal, { topic: 1 })
        await vi.advanceTimersByTimeAsync(100)
        controller.abort()
        await vi.runAllTimersAsync()
        await result
        expect(apiClient.get).not.toHaveBeenCalled()
    })
})
