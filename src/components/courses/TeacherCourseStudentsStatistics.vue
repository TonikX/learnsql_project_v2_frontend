<script setup lang="ts">
import { ref, watch, onMounted, computed } from 'vue'
import { RouterLink } from 'vue-router'

import AppSectionTitle from '@/components/ui/AppSectionTitle.vue'
import AppLoader from '@/components/ui/AppLoader.vue'
import { teacherStatisticsService } from '@/services/teacherStatisticsService'
import type { TeacherStudentStatisticsItem } from '@/types/teacherStatisticsTypes'
import { formatPercent } from '@/utils/profileFormatters'

const props = defineProps<{
    courseId: number
}>()

const items = ref<TeacherStudentStatisticsItem[]>([])
const isLoading = ref(false)
const error = ref('')

const blockStyle = "w-full mt-4 rounded-lg bg-gradient-to-r from-segment-begin to-segment-end"

const hasData = computed(() => items.value.length > 0)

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

async function loadStatistics() {
    isLoading.value = true
    error.value = ''

    try {
        const data = await teacherStatisticsService.getStudentsStatistics({ course: props.courseId })
        items.value = data.results
    } catch {
        error.value = 'Не удалось загрузить статистику студентов'
    } finally {
        isLoading.value = false
    }
}

onMounted(loadStatistics)
watch(() => props.courseId, loadStatistics)
</script>

<template>
    <AppSectionTitle title="Статистика студентов курса" icon="stats">
        <div :class="[blockStyle, 'p-4 md:p-10']">
            <div v-if="isLoading" class="flex min-h-[160px] items-center justify-center">
                <AppLoader text="Загрузка статистики" mode="inline" />
            </div>

            <p v-else-if="error" class="text-center text-danger text-lg">{{ error }}</p>

            <p v-else-if="!hasData" class="text-center text-lg">Нет студентов, записанных на курс</p>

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
    </AppSectionTitle>
</template>
