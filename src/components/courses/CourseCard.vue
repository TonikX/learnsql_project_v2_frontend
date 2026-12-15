<script setup lang="ts">
import AppButton from '@/components/ui/AppButton.vue'
import useCourseDifficulty from '@/composables/courseDifficulty';
import type { Course } from '@/types/courseTypes';
import { toRefs, computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useUserStore } from '@/stores/userStore';

const props = defineProps<{
    course: Course,
    isEnrolled: boolean,
}>()

const emits = defineEmits(['enrollCourse', ])

const { course } = toRefs(props)
const difficulty = useCourseDifficulty(course)
const courseLink = computed(() => {
    return course.value?.id 
        ? `/courses/${course.value.id}/details` 
        : '/courses/all'; // fallback
})

const available = computed(() => course.value.status !== 'soon')
const userStore = useUserStore()
const { user } = storeToRefs(userStore)
const isTeacher = computed(() => Boolean(user.value && user.value.role !== 'student'))
const canOpen = computed(() => props.isEnrolled || isTeacher.value)
</script>

<template>
    <div class="flex flex-col h-full rounded-2xl p-6 bg-gradient-to-r from-course-card-begin to-course-card-end">
        <div class="flex justify-between gap-3 md:text-lg text-text-main">
            <p>{{ course.title }}</p>
            <span
                v-if="isTeacher"
                class="shrink-0 rounded-full border border-text-main/30 px-3 py-1 text-xs"
                :class="course.accessibility ? 'text-success' : 'text-danger'"
            >
                {{ course.accessibility ? 'Открытый курс' : 'Скрытый курс' }}
            </span>
        </div>
        
        <hr class="mt-4 border-text-main">

        <p class="mt-4">Темы:</p>
        <p v-for="theme in course.themes">
            &emsp;▸ {{ theme }}
        </p>
        <p class="mt-4">Сложность: <span class="text-yellow-500">{{ difficulty[0] }}</span>{{ difficulty[1] }}</p>
        <p v-if="course.meta" class="mt-3">{{ course.meta }}</p>

        <div class="mt-auto pt-6 flex self-end justify-end">
            <AppButton v-if="available && canOpen" :to="courseLink" size="md" variant="success">
                Открыть курс
            </AppButton>

            <AppButton v-if="available && !canOpen" @click="$emit('enrollCourse', course.id)" size="md" variant="primary">
                Записаться >>
            </AppButton>

            <AppButton v-if="!available" variant="ghost" disabled>
                Скоро
            </AppButton>
        </div>
    </div>
</template>
