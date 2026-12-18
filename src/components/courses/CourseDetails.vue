<script setup lang="ts">
import { ref, watch, computed, onMounted } from 'vue'

import { storeToRefs } from 'pinia'
import { useCoursesStore } from '@/stores/courseStore'
import { useThemeStore } from '@/stores/themeStore'
import  useCourseDifficulty from '@/composables/courseDifficulty'
import AppContainer from '../layout/AppContainer.vue'
import IconTitle from '../ui/IconTitle.vue'
import AppSectionTitle from '../ui/AppSectionTitle.vue'
import type { SectionMaterials, SectionMaterialsUI } from '@/types/courseTypes'
import type { CourseGroupLeaderboardEntry } from '@/types/profileCourseProgressTypes'
import { ConnectionError, NotFoundError, ServerError } from '@/errors/network'
import AppPagination from '../ui/AppPagination.vue'
import { formatPercent } from '@/utils/profileFormatters'
import TeacherCourseStudentsStatistics from './TeacherCourseStudentsStatistics.vue'
import { useUserStore } from '@/stores/userStore.ts'


const courseStore = useCoursesStore()
const { loadCourseStats, loadMaterials, loadMaterialsContent, getCachedTopic } = courseStore
const { currentCourse, materials, materialsAlreadyLoaded } = storeToRefs(courseStore)
const hasTextbook = computed(() => currentCourse.value?.id === 22)

const userStore = useUserStore()
const { user } = storeToRefs(userStore)

const themeStore = useThemeStore()
const { resolvedTheme } = storeToRefs(themeStore)

const STATS_PER_PAGE = 10

const stats = ref<CourseGroupLeaderboardEntry[]>([])
const statScope = ref<'group' | 'all_participants'>('group')
const statPage = ref(1)
const totalPages = ref(1)
const statLoading = ref(false)
const statError = ref('')
const currentAcademicYearOnly = ref(false)

const currentAcademicPeriod = computed(() => {
    const today = new Date()
    const startYear = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1
    return `${startYear}/${startYear + 1}`
})

const statsTitle = computed(() =>
    statScope.value === 'group' ? 'Статистика учебной группы' : 'Статистика по курсу'
)

const sortedStats = computed(() => [...stats.value].sort((left, right) => {
    if (right.completion_rate !== left.completion_rate)
        return right.completion_rate - left.completion_rate

    const leftName = `${left.last_name} ${left.first_name}`.trim()
    const rightName = `${right.last_name} ${right.first_name}`.trim()
    return leftName.localeCompare(rightName, 'ru')
}))

const pagedStats = computed(() => {
    const start = (statPage.value - 1) * STATS_PER_PAGE
    return sortedStats.value.slice(start, start + STATS_PER_PAGE)
})

const averageProgress = computed(() => {
    if (stats.value.length === 0) return 0
    const total = stats.value.reduce((sum, student) => sum + student.completion_rate, 0)
    return total / stats.value.length
})

const completedStudents = computed(() => stats.value.filter(
    student => student.total_tasks > 0 && student.completion_rate >= 1
).length)

const completedTasks = computed(() => stats.value.reduce(
    (sum, student) => sum + student.completed_tasks, 0
))

function progressBarClass(student: CourseGroupLeaderboardEntry): string {
    if (student.completion_rate >= 0.75) return 'bg-emerald-500'
    if (student.completion_rate >= 0.25) return 'bg-amber-400'
    return 'bg-rose-400'
}

function studentName(student: CourseGroupLeaderboardEntry): string {
    return `${student.first_name} ${student.last_name}`.trim() || student.username
}

function handlePeriodChange() {
    statPage.value = 1
    void handleStatLoad(1)
}

const materialsSections = ref<SectionMaterialsUI[]>([])
const topicInnerHTML = ref<string | null>(null)
const currentMaterialsId = ref<number | null>(null)

const difficulty = useCourseDifficulty(currentCourse)
const title = computed(() => currentCourse.value ? currentCourse.value.title : '')
const description = computed(() => currentCourse.value ? currentCourse.value.description : '')

const handleStatLoad = async (page: number) => {
    if (!currentCourse.value || statLoading.value) 
        return

    try {
        statLoading.value = true
        statError.value = ''
        const statsData = await loadCourseStats(currentCourse.value.id, currentAcademicYearOnly.value)

        stats.value = statsData.leaderboard
        statScope.value = statsData.scope
        totalPages.value = Math.max(1, Math.ceil(statsData.leaderboard.length / STATS_PER_PAGE))
        statPage.value = Math.min(page, totalPages.value)
    } catch (err) {
        if (err instanceof ConnectionError)
            statError.value = "Ошибка подключения. Проверьте соединение с интернетом"
        else if (err instanceof NotFoundError)
            statError.value = "Курс не найден"
        else if (err instanceof ServerError)
            statError.value = "Ошибка сервера. Попробуйте позже"
        else
            statError.value = "Неизвестная ошибка"
    } finally {
        statLoading.value = false
    }
}

const handleMaterialsLoad = async () => {
    if (!currentCourse.value || materialsAlreadyLoaded.value) 
        return

    try {
        await loadMaterials(currentCourse.value.id)
    } catch (err) {
        console.error(err)
    }
}

const handleTopicLoad = async (materialsId: number) => {
    const cached = getCachedTopic(materialsId)
    currentMaterialsId.value = materialsId

    if (cached && cached.content) {
        topicInnerHTML.value = cached.content.content
        return
    }

    try {
        const loaded = await loadMaterialsContent(materialsId)
        if (loaded) 
            topicInnerHTML.value = loaded.content
    } catch (err) {
        console.error(err)
    }
}

const toggleSection = async (sectionIndex: number) => {
    const state = materialsSections.value[sectionIndex]?.open
    if (state === undefined)
        return

    materialsSections.value[sectionIndex]!.open = !state
}  

const loadStatsAndMaterials = async (page: number) => await Promise.all([handleStatLoad(page), handleMaterialsLoad()])

watch(materials, (sections: SectionMaterials[]) => {
    materialsSections.value = sections
    .map(section => {
        return { 
            ...section,
            open: false,
        }
    })
    .sort((sec1, sec2) => sec1.number - sec2.number)
}, { immediate: true })

// event listeners to reload statistics
onMounted(async() => await loadStatsAndMaterials(statPage.value))
watch(currentCourse, async() => await loadStatsAndMaterials(statPage.value))
watch(statPage, async(page: number) => { await handleStatLoad(page) })

// Consts for UI
const blockStyle = "w-full mt-4 rounded-lg bg-gradient-to-r from-segment-begin to-segment-end"
const materialsBaseStyle = "p-2 md:p-6 overflow-y-scroll max-h-[100dvh]"
const skeletonBarStyle = "h-4 rounded-full bg-gray-500/40 animate-pulse"
const skeletonWidths = [95, 90, 82, 72, 72, 65, 60, 40, 35, 25]
</script>

<template>
<AppContainer class="flex flex-col gap-10">
    <div>
        <div class="flex items-center justify-between">
            <IconTitle :title="title" icon="course-tiles"></IconTitle>
            <p class="hidden md:block">
                Сложность: <span class="text-yellow-500">{{ difficulty[0] }}</span>{{ difficulty[1] }}
            </p>
        </div>
        
        <div v-html="description" :class="[blockStyle, 'p-4 md:p-10']"></div>
    </div>
    
    <AppSectionTitle :title="statsTitle" icon="stats">
        <div :class="[blockStyle, 'p-4 md:p-8']">
            <div v-if="user && user.role !== 'student'" class="mb-6 flex justify-end">
                <label class="flex w-full flex-col gap-1 text-sm sm:w-72">
                    <span class="opacity-70">Период статистики</span>
                    <select
                        v-model="currentAcademicYearOnly"
                        class="h-10 rounded-lg border border-text-main/30 bg-card px-3 text-text-main focus:outline-none focus:ring-2 focus:ring-primary-action/30"
                        @change="handlePeriodChange"
                    >
                        <option :value="false">За все учебные годы</option>
                        <option :value="true">Текущий учебный год ({{ currentAcademicPeriod }})</option>
                    </select>
                </label>
            </div>
            <template v-if="!statLoading && !statError && stats.length > 0">
                <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div class="rounded-lg border border-text-main/10 bg-white/30 p-4 dark:bg-black/10">
                        <p class="text-3xl font-semibold">{{ stats.length }}</p>
                        <p class="mt-1 text-sm opacity-70">Студентов</p>
                    </div>
                    <div class="rounded-lg border border-text-main/10 bg-white/30 p-4 dark:bg-black/10">
                        <p class="text-3xl font-semibold">{{ formatPercent(averageProgress) }}</p>
                        <p class="mt-1 text-sm opacity-70">Средний прогресс</p>
                    </div>
                    <div class="rounded-lg border border-text-main/10 bg-white/30 p-4 dark:bg-black/10">
                        <p class="text-3xl font-semibold">{{ completedStudents }}</p>
                        <p class="mt-1 text-sm opacity-70">Завершили курс</p>
                    </div>
                    <div class="rounded-lg border border-text-main/10 bg-white/30 p-4 dark:bg-black/10">
                        <p class="text-3xl font-semibold">{{ completedTasks }}</p>
                        <p class="mt-1 text-sm opacity-70">Решено задач</p>
                    </div>
                </div>

                <div class="mt-8">
                    <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                        <h3 class="text-lg font-semibold">Прогресс студентов</h3>
                        <p class="text-sm opacity-60">Процент выполненных задач</p>
                    </div>
                    <div class="divide-y divide-text-main/10">
                        <div
                            v-for="(student, index) in pagedStats"
                            :key="student.username"
                            class="flex items-start gap-3 py-4"
                            :title="`${student.username}: ${student.completed_tasks} из ${student.total_tasks} задач`"
                        >
                            <span class="w-6 pt-1 text-sm tabular-nums opacity-50">
                                {{ (statPage - 1) * STATS_PER_PAGE + index + 1 }}
                            </span>
                            <div class="min-w-0 flex-1">
                                <div class="mb-2 flex items-baseline justify-between gap-3">
                                    <p
                                        class="truncate font-medium"
                                        :class="{ 'text-orange-500': user?.username === student.username }"
                                    >
                                        {{ studentName(student) }}
                                    </p>
                                    <span class="shrink-0 font-semibold tabular-nums">
                                        {{ formatPercent(student.completion_rate) }}
                                    </span>
                                </div>
                                <div class="flex items-center gap-3">
                                    <div
                                        class="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-text-main/10"
                                        role="progressbar"
                                        :aria-label="`Прогресс: ${studentName(student)}`"
                                        aria-valuemin="0"
                                        aria-valuemax="100"
                                        :aria-valuenow="Math.round(student.completion_rate * 100)"
                                    >
                                        <div
                                            class="h-full rounded-full transition-[width] duration-500"
                                            :class="progressBarClass(student)"
                                            :style="{ width: `${student.completion_rate * 100}%` }"
                                        ></div>
                                    </div>
                                    <span class="w-12 shrink-0 text-right text-sm tabular-nums opacity-60">
                                        {{ student.completed_tasks }}/{{ student.total_tasks }}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </template>
            <!-- Loading skeleton -->
            <div v-if="statLoading" class="flex flex-col gap-5 py-5">
                <div 
                    v-for="(w, i) in skeletonWidths" :key="i" 
                    class="flex w-full items-center gap-4"
                >
                    <div :class="[skeletonBarStyle, 'w-28 shrink-0']"></div>
                    <div :class="skeletonBarStyle" :style="{ width: w + '%' }"></div>
                </div>
            </div>
            <!-- Show errors if occur -->
            <div v-if="!statLoading && statError" class="flex min-h-40 items-center justify-center">
                <p class="text-danger text-lg">{{ statError }}</p>
            </div>
            <!-- Empty state -->
            <div v-if="!statLoading && !statError && stats.length === 0" class="flex min-h-40 items-center justify-center">
                <p class="text-lg">Нет данных для отображения</p>
            </div>
        </div>

        <AppPagination
            v-if="stats.length > 0"
            :range="9"
            :current-page="statPage"
            :page-count="totalPages"
            @page-update="handleStatLoad"
        >
        </AppPagination>
    </AppSectionTitle>

    <TeacherCourseStudentsStatistics
        v-if="user && user.role !== 'student' && currentCourse"
        :course-id="currentCourse.id"
    />

    <AppSectionTitle v-if="hasTextbook || materialsAlreadyLoaded" title="Методические материалы" icon="materials">
        <RouterLink v-if="hasTextbook" to="/textbook"
            class="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-course-grid-stroke bg-course-grid p-5 hover:border-current">
            <span>
                <strong class="block text-lg">Учебник SQL · Оператор SELECT</strong>
                <span class="text-sm">15 уроков с примерами и практикой в MySQL без расхода попыток</span>
            </span>
            <span class="rounded-md bg-primary-action px-4 py-2 text-white">Открыть учебник →</span>
        </RouterLink>
        <div v-if="materialsAlreadyLoaded" :class="[blockStyle, 'flex']">
            <div :class="[materialsBaseStyle, 'w-1/4']">
                <!-- sections list -->
                <ul> 
                    <li v-for="(section, i) in materialsSections" :key="i" class="pb-2">
                        <div 
                            class="flex justify-between border-dashed border-t-2 border-text-main pt-2 cursor-pointer"
                            @click="async () => await toggleSection(i)"
                        >
                            <span class="font-bold">{{ i + 1 }}. {{ section.section_name }}</span>
                            <span class="text-lg">{{ section.open ? '-' : '+' }}</span>
                        </div>
                        <!-- topics list -->
                        <ul v-if="section.open">
                            <li 
                                v-for="topic in section.topics_of_this_section" :key="topic.id" 
                                class="pl-2 md: pl-8 cursor-pointer hover:bg-course-card-begin"
                                @click="async () => handleTopicLoad(topic.id)"
                            >
                                > <span :class="topic.id === currentMaterialsId ? 'underline' : ''">
                                    {{ topic.topic_name }}
                                </span> 
                            </li>
                        </ul>
                    </li>
                </ul>
            </div>
            <div
                v-if="topicInnerHTML" 
                :class="[
                    materialsBaseStyle,
                    'w-3/4 html-links md:max-w-none break-all',
                    resolvedTheme === 'dark' ? 'md:prose md:prose-invert' : 'md:prose'
                ]"
                v-html="topicInnerHTML"
            ></div>
            <p v-else class="m-auto italic">[Выберите раздел с материалами]</p>
        </div>
    </AppSectionTitle>
</AppContainer>
</template>

<style scoped>
:deep(pre), 
:deep(code) {
    color: #ffffff !important;
    text-shadow: none !important;
}

:deep(.prose table) {
    width: auto;
}

:deep(.prose tr),
:deep(.prose td) {
    border: 1px solid rgba(0, 0, 0, 1);
}

:deep([data-theme="dark"] .prose tr),
:deep([data-theme="dark"] .prose td) {
    border: 1px solid rgba(255, 255, 255, 1);
}
</style>
