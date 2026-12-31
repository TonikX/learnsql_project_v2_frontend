<script setup lang="ts">
import { ref, watch } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { bookLink, catalogue, type BookEntry } from '@/services/textbookService'

const props = defineProps<{ entries?: BookEntry[] }>()
const auth = useAuthStore()
const books = ref<BookEntry[]>([])
const failed = ref(false)
const loading = ref(false)

watch(() => [props.entries, auth.isAuth], async (_, __, cleanup) => {
    let active = true
    cleanup(() => { active = false })
    books.value = []
    failed.value = false
    loading.value = false
    if (props.entries || !auth.isAuth) return
    loading.value = true
    try {
        const entries = await catalogue()
        if (active) books.value = entries
    } catch {
        if (active) failed.value = true
    } finally {
        if (active) loading.value = false
    }
}, { immediate: true })
</script>

<template>
    <div class="grid gap-3" :class="{ 'sm:grid-cols-2': entries?.length !== 1 }">
        <RouterLink v-for="book in entries ?? books" :key="book.course_id + '-' + book.book_id"
            :to="bookLink(book.course_id, book.book_id)"
            class="rounded-lg border border-course-grid-stroke bg-course-grid p-4 hover:border-current">
            <span class="block text-sm">Курс · {{ book.course_title }}</span>
            <strong class="my-2 block text-lg">{{ book.title }}</strong>
            <span class="underline underline-offset-4">Открыть учебник →</span>
        </RouterLink>
        <p v-if="loading" role="status">Загрузка учебников…</p>
        <RouterLink v-else-if="!entries && !failed && !books.length" to="/textbook"
            class="rounded-lg border border-course-grid-stroke bg-course-grid p-4 hover:border-current">
            <span class="block text-sm">Открытый учебник · 15 уроков</span>
            <strong class="my-2 block text-lg">SQL · Оператор SELECT</strong>
            <span class="underline underline-offset-4">Читать открытый учебник →</span>
        </RouterLink>
        <p v-if="failed" role="alert">Не удалось загрузить список учебников курса.</p>
    </div>
</template>
