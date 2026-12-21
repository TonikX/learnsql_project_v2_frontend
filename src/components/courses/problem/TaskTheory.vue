<script setup lang="ts">
import { ref, watch } from 'vue'
import { bookLink, taskTheory } from '@/services/textbookService'
import LessonContent from '../LessonContent.vue'

const props = defineProps<{ course: number, task: number, incorrect: boolean }>()
const lessons = ref<Awaited<ReturnType<typeof taskTheory>>>([])
const selected = ref<number>()
const failed = ref(false)

watch(() => [props.course, props.task], async (_, __, cleanup) => {
    let active = true
    cleanup(() => { active = false })
    lessons.value = []
    failed.value = false
    selected.value = undefined
    try {
        const items = await taskTheory(props.course, props.task)
        if (active) lessons.value = items
    } catch {
        if (active) failed.value = true
    }
}, { immediate: true })

watch([() => props.incorrect, lessons], ([incorrect, items]) => {
    if (incorrect && !selected.value) {
        selected.value = (items.find(item => !item.completed) ?? items[0])?.id
    }
})
</script>

<template>
    <p v-if="failed" class="my-4 text-sm">Не удалось загрузить теорию к заданию.</p>
    <section v-else-if="lessons.length" class="my-4 rounded-lg bg-course-grid p-4">
        <h3 class="font-bold" aria-live="polite">
            {{ incorrect ? 'Посмотрите перед следующей попыткой' : 'Теория к заданию' }}
        </h3>
        <div v-for="lesson in lessons" :key="lesson.id" class="mt-2">
            <button type="button" class="text-left underline underline-offset-4" :aria-expanded="selected === lesson.id"
                @click="selected = selected === lesson.id ? undefined : lesson.id">
                {{ lesson.completed ? '✓ ' : '' }}{{ lesson.title }}
            </button>
            <template v-if="selected === lesson.id">
                <LessonContent :course="course" :lesson="lesson" @completed="lesson.completed = $event" />
                <RouterLink class="text-sm underline" target="_blank" rel="noopener"
                    :to="bookLink(course, lesson.book_id, lesson.id)">Открыть в учебнике ↗</RouterLink>
            </template>
        </div>
    </section>
</template>
