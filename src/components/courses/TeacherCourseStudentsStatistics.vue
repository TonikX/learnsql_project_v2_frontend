<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { RouterLink } from 'vue-router'

import AppSectionTitle from '@/components/ui/AppSectionTitle.vue'
import AppLoader from '@/components/ui/AppLoader.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import { useStudentStatistics } from './useStudentStatistics'
import { studentGroupService } from '@/services/studentGroupService'
import type { TeacherStudentStatisticsItem } from '@/types/teacherStatisticsTypes'
import type { StudentGroup, UniversityChoice } from '@/types/userTypes'
import { formatPercent } from '@/utils/profileFormatters'

const props = defineProps<{
    courseId: number
}>()

const { filters, page: currentPage, size, total: totalCount, pages: totalPages,
    items, isLoading, error, load: handlePageChange, apply: applyFilters, reset: resetFilters } =
    useStudentStatistics(() => props.courseId)
const groups = ref<StudentGroup[]>([])
const universities = ref<UniversityChoice[]>([])
const blockStyle = "w-full mt-4 rounded-lg bg-gradient-to-r from-segment-begin to-segment-end"
const inputClass = 'h-10 w-full rounded-lg border border-text-main/30 bg-card px-3 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary-action/30'

const hasData = computed(() => items.value.length > 0)
const periods = computed(() => Array.from(
    new Set(groups.value.map(group => group.period).filter((period): period is string => Boolean(period)))
).sort().reverse())
const hasActiveFilters = computed(() => Object.values(filters).some(value => value !== ''))

function formatDate(value: string | null): string {
    if (!value) return '—'
    return new Date(value).toLocaleDateString('ru-RU')
}

function displayName(item: TeacherStudentStatisticsItem): string {
    const fullName = `${item.first_name} ${item.last_name}`.trim()
    return fullName || item.username
}

function groupLabel(item: TeacherStudentStatisticsItem): string {
    if (!item.group) return '—'
    return [item.group.title, item.group.period].filter(Boolean).join(' • ')
}

function groupOptionLabel(group: StudentGroup): string {
    return [group.title ?? group.name, group.period].filter(Boolean).join(' • ')
}

async function loadFilterOptions() {
    try {
        const [groupData, universityData] = await Promise.all([
            studentGroupService.getStudentGroups(),
            studentGroupService.getChoiceValues<UniversityChoice>('university'),
        ])
        groups.value = Array.isArray(groupData) ? groupData : groupData.results
        universities.value = universityData
    } catch {
        groups.value = []
        universities.value = []
    }
}

onMounted(loadFilterOptions)
</script>

<template>
    <AppSectionTitle title="Статистика студентов курса" icon="stats">
        <form class="mt-4 rounded-lg border border-text-main/20 p-4" @submit.prevent="applyFilters">
            <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <label class="text-sm">
                    <span class="mb-1 block">Студент</span>
                    <input v-model.trim="filters.search" :class="inputClass" type="search" placeholder="Имя, логин или email">
                </label>
                <label class="text-sm">
                    <span class="mb-1 block">Группа</span>
                    <select v-model="filters.group" :class="inputClass">
                        <option value="">Все группы</option>
                        <option v-for="group in groups" :key="group.id" :value="String(group.id)">
                            {{ groupOptionLabel(group) }}
                        </option>
                    </select>
                </label>
                <label class="text-sm">
                    <span class="mb-1 block">Учебный год</span>
                    <input v-model.trim="filters.period" :class="inputClass" list="stats-years" placeholder="Все годы">
                    <datalist id="stats-years">
                        <option v-for="period in periods" :key="period" :value="period">{{ period }}</option>
                    </datalist>
                </label>
                <label class="text-sm">
                    <span class="mb-1 block">Вуз</span>
                    <select v-model="filters.university" :class="inputClass">
                        <option value="">Все вузы</option>
                        <option v-for="university in universities" :key="university.id" :value="String(university.id)">
                            {{ university.name }}
                        </option>
                    </select>
                </label>
                <label class="text-sm">
                    <span class="mb-1 block">Завершение курса</span>
                    <select v-model="filters.status" :class="inputClass">
                        <option value="">Все студенты</option>
                        <option value="completed">Завершили</option>
                        <option value="active">Не завершили</option>
                    </select>
                </label>
                <label class="text-sm">
                    <span class="mb-1 block">Сортировка</span>
                    <select v-model="filters.ordering" :class="inputClass">
                        <option value="">Фамилия: А–Я</option>
                        <option value="-account__last_name">Фамилия: Я–А</option>
                        <option value="-completion_rate">Прогресс: по убыванию</option>
                        <option value="completion_rate">Прогресс: по возрастанию</option>
                        <option value="-attempts_total">Попытки: по убыванию</option>
                        <option value="attempts_total">Попытки: по возрастанию</option>
                        <option value="-last_activity_at">Активность: сначала недавние</option>
                        <option value="last_activity_at">Активность: сначала давние</option>
                        <option value="-date_start">Дата начала: сначала новые</option>
                        <option value="date_start">Дата начала: сначала ранние</option>
                    </select>
                </label>
                <label class="text-sm">
                    <span class="mb-1 block">Начали обучение с</span>
                    <input :max="filters.started_before" v-model="filters.started_after" :class="inputClass" type="date">
                </label>
                <label class="text-sm">
                    <span class="mb-1 block">Начали обучение по</span>
                    <input :min="filters.started_after" v-model="filters.started_before" :class="inputClass" type="date">
                </label>
                <label class="text-sm">
                    <span class="mb-1 block">Строк на странице</span>
                    <select v-model.number="size" :class="inputClass" @change="handlePageChange(1)">
                        <option v-for="n in [10, 25, 50, 100]" :key="n" :value="n">{{ n }}</option>
                    </select>
                </label>
                <label class="text-sm">
                    <span class="mb-1 block">Поиск по названию группы</span>
                    <input v-model.trim="filters.group_title" :class="inputClass" type="search" placeholder="Часть названия">
                </label>
            </div>
            <div class="mt-4 flex flex-wrap gap-2">
                <AppButton type="submit" size="sm">Применить фильтры</AppButton>
                <AppButton type="button" size="sm" variant="secondary" :disabled="!hasActiveFilters" @click="resetFilters">
                    Сбросить
                </AppButton>
            </div>
        </form>

        <div :class="[blockStyle, 'p-4 md:p-10']">
            <p v-if="!isLoading && !error" class="mb-4 text-sm">Найдено студентов: {{ totalCount }}</p>

            <div v-if="isLoading" class="flex min-h-[160px] items-center justify-center">
                <AppLoader text="Загрузка статистики" mode="inline" />
            </div>

            <p v-else-if="error" class="text-center text-danger text-lg">{{ error }} <button class="underline" @click="handlePageChange(currentPage)">Повторить</button></p>

            <p v-else-if="!hasData" class="text-center text-lg">
                {{ hasActiveFilters ? 'По выбранным фильтрам студенты не найдены' : 'Нет студентов, записанных на курс' }}
            </p>

            <div v-else class="overflow-x-auto">
                <table class="w-full text-left text-sm">
                    <thead>
                        <tr class="border-b border-text-main/40">
                            <th class="pb-3 pr-4 font-bold">Студент</th>
                            <th class="pb-3 pr-4 font-bold">Группа</th>
                            <th class="pb-3 pr-4 font-bold">Прогресс</th>
                            <th class="pb-3 pr-4 font-bold">Попытки</th>
                            <th class="pb-3 pr-4 font-bold">Активность</th>
                            <th class="pb-3 font-bold">Профиль</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr
                            v-for="item in items"
                            :key="item.id"
                            class="border-b border-text-main/20 last:border-0"
                        >
                            <td class="py-3 pr-4">
                                <div>{{ displayName(item) }}</div>
                                <div class="text-xs opacity-70">@{{ item.username }}</div>
                            </td>
                            <td class="py-3 pr-4">{{ groupLabel(item) }}</td>
                            <td class="py-3 pr-4">
                                {{ item.completed_tasks }}/{{ item.total_tasks }}
                                ({{ formatPercent(item.completion_rate) }})
                            </td>
                            <td class="py-3 pr-4">
                                {{ item.successful_attempts_count }}/{{ item.attempts_count }}
                                ({{ formatPercent(item.attempt_success_rate) }})
                            </td>
                            <td class="py-3 pr-4">{{ formatDate(item.last_activity_at) }}</td>
                            <td class="py-3">
                                <RouterLink
                                    :to="`/students/${item.user_id}/profile`"
                                    class="underline hover:opacity-80"
                                >
                                    открыть
                                </RouterLink>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <AppPagination
            v-if="totalCount > size && !isLoading && !error"
            :range="5"
            :current-page="currentPage"
            :page-count="totalPages"
            @page-update="handlePageChange"
        />
    </AppSectionTitle>
</template>
