<script setup lang="ts">
import { RouterLink } from 'vue-router'

import AppSectionTitle from '@/components/ui/AppSectionTitle.vue'
import AppLoader from '@/components/ui/AppLoader.vue'
import { useStudentStatistics } from './useStudentStatistics'
import type { TeacherStudentStatisticsItem } from '@/types/teacherStatisticsTypes'
import { formatPercent } from '@/utils/profileFormatters'

const props = defineProps<{
    courseId: number
}>()

const { filters, page, size, total, pages, items, isLoading, error, load, apply, reset } =
    useStudentStatistics(() => props.courseId)

const blockStyle = "w-full mt-4 rounded-lg bg-gradient-to-r from-segment-begin to-segment-end"

const control = 'mt-1 h-10 w-full min-w-0 rounded-lg border border-text-main/30 bg-auth-input px-3 text-app-text'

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

</script>

<template>
    <AppSectionTitle title="Статистика студентов курса" icon="stats">
        <div :class="[blockStyle, 'p-4 md:p-10']">
            <form class="mb-6 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4" @submit.prevent="apply">
                <label class="sm:col-span-2">Студент
                    <input v-model.trim="filters.search" type="search" :class="control" placeholder="Имя, фамилия, логин или почта" />
                </label>
                <label>Группа
                    <input v-model.trim="filters.group_title" :class="control" placeholder="Название группы" />
                </label>
                <label>Учебный год
                    <input v-model.trim="filters.period" :class="control" placeholder="2025/2026" />
                </label>
                <label>Статус курса
                    <select v-model="filters.status" :class="control">
                        <option value="">Все студенты</option>
                        <option value="completed">Завершили</option>
                        <option value="active">Не завершили</option>
                    </select>
                </label>
                <label>Начало обучения с
                    <input v-model="filters.started_after" type="date" :max="filters.started_before" :class="control" />
                </label>
                <label>Начало обучения по
                    <input v-model="filters.started_before" type="date" :min="filters.started_after" :class="control" />
                </label>
                <div class="flex flex-wrap items-end gap-3">
                    <button class="h-10 rounded-lg bg-primary-action px-4 font-bold text-white" type="submit">Найти</button>
                    <button class="h-10 underline" type="button" @click="reset">Сбросить</button>
                </div>
            </form>
            <div class="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <span aria-live="polite">{{ isLoading || error ? '' : 'Найдено: ' + total }}</span>
                <label>Строк на странице
                    <select v-model.number="size" class="rounded-lg bg-auth-input p-2 text-app-text" @change="load(1)">
                        <option v-for="n in [10, 25, 50, 100]" :key="n" :value="n">{{ n }}</option>
                    </select>
                </label>
            </div>
            <div v-if="isLoading" class="flex min-h-[160px] items-center justify-center">
                <AppLoader text="Загрузка статистики" mode="inline" />
            </div>

            <p v-else-if="error" role="alert" class="text-center text-danger text-lg">
                {{ error }} <button class="underline" @click="load(page)">Повторить</button>
            </p>

            <p v-else-if="!items.length" class="text-center text-lg">Студенты не найдены</p>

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
            <nav v-if="!error && !isLoading && pages > 1" aria-label="Страницы статистики"
                 class="mt-5 flex flex-wrap items-center justify-center gap-4 text-sm">
                <button class="rounded-lg border px-3 py-2 disabled:opacity-40" :disabled="page === 1" @click="load(page - 1)">Назад</button>
                <span>{{ page }} из {{ pages }}</span>
                <button class="rounded-lg border px-3 py-2 disabled:opacity-40" :disabled="page >= pages" @click="load(page + 1)">Далее</button>
            </nav>
        </div>
    </AppSectionTitle>
</template>
