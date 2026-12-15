import { expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { teacherStatisticsService } from '@/services/teacherStatisticsService'
import { useStudentStatistics } from './useStudentStatistics'

vi.mock('@/services/teacherStatisticsService', () => ({
    teacherStatisticsService: { getStudentsStatistics: vi.fn() },
}))
const get = vi.mocked(teacherStatisticsService.getStudentsStatistics)
const result = { results: [], count: 51, next: null, previous: null }

it('pages with applied filters, preserves false and resets on course change', async () => {
    get.mockResolvedValue(result)
    const course = ref(22)
    const state = useStudentStatistics(() => course.value)
    Object.assign(state.filters, { status: 'active', group_title: 'A', search: 'Ivan' })
    await state.apply()
    expect(state.pages.value).toBe(3)
    state.filters.search = 'draft'
    await state.load(2)
    expect(get).toHaveBeenLastCalledWith({
        course: 22, page: 2, page_size: 25, is_completed: false, group_title: 'A', search: 'Ivan',
    })
    course.value = 23
    await nextTick()
    expect(get).toHaveBeenLastCalledWith({ course: 23, page: 1, page_size: 25 })
})

it('keeps sorting and numeric filters across pages', async () => {
    get.mockResolvedValue(result)
    const state = useStudentStatistics(() => 22)
    Object.assign(state.filters, { group: '7', university: '5', ordering: '-attempts_total' })
    state.size.value = 10
    await state.apply()
    await state.load(2)
    expect(get).toHaveBeenLastCalledWith({
        course: 22, page: 2, page_size: 10, group: 7, university: 5, ordering: '-attempts_total',
    })
})

it('ignores a late response from a previous search', async () => {
    let finish!: (value: typeof result) => void
    get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    get.mockResolvedValueOnce({ ...result, count: 0 })
    const state = useStudentStatistics(() => 22)
    await state.reset()
    finish(result)
    await nextTick()
    expect(state.total.value).toBe(0)
})
