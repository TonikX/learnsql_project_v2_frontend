<script setup lang="ts">
import BookIndex from '@/components/courses/BookIndex.vue'
import { useAuthStore } from '@/stores/authStore'
const auth = useAuthStore()
</script>

<template>
    <div class="mx-auto max-w-6xl px-4 py-10">
        <h1 class="mb-6 text-3xl font-bold">Учебники по курсам</h1>
        <BookIndex />
        <RouterLink v-if="auth.isAuth" class="mt-6 block underline" to="/textbook">
            Открытая версия SELECT без отметок об изучении →
        </RouterLink>
        <RouterLink v-if="!auth.isAuth" class="mt-6 block underline" to="/login?redirect=/textbooks">
            Войти и посмотреть материалы доступных курсов →
        </RouterLink>
    </div>
</template>
