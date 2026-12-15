import { computed, reactive, ref, watch } from 'vue'
import { teacherStatisticsService } from '@/services/teacherStatisticsService'
import type { TeacherStudentStatisticsItem } from '@/types/teacherStatisticsTypes'

const blank = () => ({
    search: '', group: '', university: '', ordering: '', group_title: '', period: '', status: '', started_after: '', started_before: '',
})

export function useStudentStatistics(courseId: () => number) {
    const filters = reactive(blank())
    const applied = ref(blank())
    const page = ref(1)
    const size = ref(25)
    const total = ref(0)
    const pages = computed(() => Math.ceil(total.value / size.value))
    const items = ref<TeacherStudentStatisticsItem[]>([])
    const isLoading = ref(false)
    const error = ref('')
    let request = 0

    async function load(next: number) {
        const id = ++request
        const { status, group, university, ...fields } = applied.value
        page.value = next
        isLoading.value = true
        error.value = ''
        try {
            const data = await teacherStatisticsService.getStudentsStatistics({
                ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value)),
                group: group ? Number(group) : undefined,
                university: university ? Number(university) : undefined,
                course: courseId(), page: next, page_size: size.value,
                is_completed: status === '' ? undefined : status === 'completed',
            })
            if (id !== request) return
            items.value = data.results
            total.value = data.count
        } catch {
            if (id === request) error.value = 'Не удалось загрузить статистику студентов'
        } finally {
            if (id === request) isLoading.value = false
        }
    }

    function apply() {
        applied.value = { ...filters }
        return load(1)
    }

    function reset() {
        Object.assign(filters, blank())
        return apply()
    }

    watch(courseId, reset, { immediate: true })
    return { filters, page, size, total, pages, items, isLoading, error, load, apply, reset }
}
