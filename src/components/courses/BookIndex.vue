<script setup lang="ts">
import { ref, watch } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { bookLink, catalogue, type BookEntry } from '@/services/textbookService'

const props = defineProps<{ course?: number }>()
const emit = defineEmits<{ available: [value: boolean] }>()
const auth = useAuthStore()
const books = ref<BookEntry[]>([])
const failed = ref(false)

watch(() => [props.course, auth.isAuth], async (_, __, cleanup) => {
    let active = true
    cleanup(() => { active = false })
    books.value = []
    failed.value = false
    if (!auth.isAuth) return
    try {
        const entries = await catalogue(props.course)
        if (active) {
            books.value = entries
            emit('available', entries.length > 0)
        }
    } catch {
        if (active) failed.value = true
    }
}, { immediate: true })
</script>

<template>
    <div class="grid gap-3 sm:grid-cols-2">
        <RouterLink v-for="book in books" :key="book.course_id + '-' + book.book_id"
            :to="bookLink(book.course_id, book.book_id)"
            class="rounded-lg border border-course-grid-stroke bg-course-grid p-4 hover:border-current">
            <span class="block text-sm">Курс · {{ book.course_title }}</span>
            <strong class="my-2 block text-lg">{{ book.title }}</strong>
            <span class="underline underline-offset-4">Открыть учебник →</span>
        </RouterLink>
        <RouterLink v-if="(!course && !books.length) || (course === 22 && !books.some(b => b.book_id))" to="/textbook"
            class="rounded-lg border border-course-grid-stroke bg-course-grid p-4 hover:border-current">
            <span class="block text-sm">Открытый учебник · 15 уроков</span>
            <strong class="my-2 block text-lg">SQL · Оператор SELECT</strong>
            <span class="underline underline-offset-4">Читать открытый учебник →</span>
        </RouterLink>
        <p v-if="failed" role="alert">Не удалось загрузить список учебников курса.</p>
    </div>
</template>
