import apiClient from '@/api/client'
import { extractApiErrorMessage, getApiErrorStatus, NotFoundError } from '@/errors/network'

export interface ResultTable {
    columns: string[]
    rows: (string | number | null)[][]
}

export interface Textbook {
    tables: (ResultTable & { title: string })[]
    extra: string
    lessons: {
        title: string
        question: string
        intro: string
        example: string
        result: ResultTable
        explanation: string
        mistake: string
        exercise: string
        answer: string
        note: string
    }[]
}

export interface PracticeResult {
    error?: string
    actual?: ResultTable
    expected?: ResultTable
    second?: boolean
}

export async function loadTextbook() {
    const { data } = await apiClient.get<Textbook>('/api/course-22/book.json')
    if (!data.lessons?.length) throw new Error('В учебнике нет уроков')
    return data
}

export async function runPractice(topic: number, sql: string, grade: boolean, signal: AbortSignal): Promise<PracticeResult> {
    const url = '/api/course-22/practice/'
    try {
        const { data } = await apiClient.post<{ ticket: string }>(url, { topic, sql, grade }, { signal })
        const deadline = Date.now() + 60000
        while (!signal.aborted && Date.now() < deadline) {
            await new Promise(resolve => setTimeout(resolve, 750))
            if (signal.aborted) break
            const response = await apiClient.get<PracticeResult>(url + encodeURIComponent(data.ticket) + '/', { signal })
            if (response.status !== 202) return response.data
        }
        return { error: 'Песочница не ответила за минуту.' }
    } catch (error) {
        if (error instanceof NotFoundError) return { error: 'Проверьте доступ к курсу № 22 или запустите запрос заново.' }
        if (getApiErrorStatus(error) === 429) return { error: 'Слишком много запусков. Подождите минуту.' }
        return { error: extractApiErrorMessage(error, 'Песочница временно недоступна.') }
    }
}
