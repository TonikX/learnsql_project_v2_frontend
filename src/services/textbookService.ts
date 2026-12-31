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

export interface BookEntry {
    course_id: number
    course_title: string
    book_id: number
    title: string
}

export interface OutlineItem {
    id: number
    title: string
    section: string
    section_id: number
    can_track: boolean
    completed: boolean
}

export interface CourseBook {
    title: string
    course_title: string
    lessons: OutlineItem[]
}

export function bookLink(course: number, book: number, lesson?: number) {
    return { name: 'course-textbook', params: { course, book, lesson } }
}

export function materialsLink(books: BookEntry[]) {
    const first = books[0]
    if (!first) return null
    if (books.length === 1) return bookLink(first.course_id, first.book_id)
    return { name: 'details', params: { course_id: first.course_id }, hash: '#materials' }
}

export async function catalogue(course?: number) {
    return (await apiClient.get<BookEntry[]>(course ? `/api/courses/${course}/textbooks/` : '/api/textbooks/')).data
}

export async function courseBook(course: number, book: number) {
    return (await apiClient.get<CourseBook>(`/api/courses/${course}/textbooks/${book}/`)).data
}

export async function taskTheory(course: number, task: number) {
    return (await apiClient.get<(OutlineItem & { book_id: number })[]>(`/api/courses/${course}/tasks/${task}/theory/`)).data
}

export async function lessonBody(course: number, lesson: number) {
    return (await apiClient.get<{ content: string }>(`/api/courses/${course}/lessons/${lesson}/`)).data.content
}

export async function saveProgress(course: number, lesson: number, completed: boolean) {
    await apiClient.put(`/api/courses/${course}/lessons/${lesson}/`, { completed })
}

export interface Exercise {
    id: number
    title: string
    text: string
    hint: string
    answer?: string
    note?: string
    database: string
    second: boolean
    tables: { name: string, columns: string[] }[]
}

export type ExerciseScope = { course_id: number, lesson_id: number } | { topic: number }

const url = '/api/lesson-exercises/'

export async function loadExercises(scope: ExerciseScope, signal: AbortSignal) {
    return (await apiClient.get<Exercise[]>(url, { params: scope, signal })).data
}

export async function runPractice(exerciseId: number, sql: string, grade: boolean, signal: AbortSignal,
    scope: ExerciseScope): Promise<PracticeResult> {
    try {
        const { data } = await apiClient.post<{ ticket: string }>(url, { exercise_id: exerciseId, sql, grade, ...scope }, { signal })
        const deadline = Date.now() + 60000
        while (!signal.aborted && Date.now() < deadline) {
            await new Promise(resolve => setTimeout(resolve, 750))
            if (signal.aborted) break
            const response = await apiClient.get<PracticeResult>(url + encodeURIComponent(data.ticket) + '/', { signal })
            if (response.status !== 202) return response.data
        }
        return { error: 'Песочница не ответила за минуту.' }
    } catch (error) {
        if (error instanceof NotFoundError) return { error: 'Проверьте доступ к курсу или запустите запрос заново.' }
        if (getApiErrorStatus(error) === 429) return { error: 'Слишком много запусков. Подождите минуту.' }
        return { error: extractApiErrorMessage(error, 'Песочница временно недоступна.') }
    }
}
