<script setup lang="ts">
import { computed, watch, ref } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import AppContainer from '@/components/layout/AppContainer.vue'
import CourseCard from '@/components/courses/CourseCard.vue'
import { useCoursesStore } from '@/stores/courseStore'
import { useUserStore } from '@/stores/userStore'
import type { Course } from '@/types/courseTypes'
import {
    DEFAULT_COURSE_ACCESSIBILITY_FILTER,
    filterCoursesByAccessibility,
    type CourseAccessibilityFilter,
} from '@/utils/courseFilters'


const route = useRoute()
const props = defineProps({
    enrolledOnly: {
        type: Boolean,
        default: false
    }
})

const store = useCoursesStore()
const { courses } = storeToRefs(store)
const { loadAllCourses, enrollToCourse, loadEnrolledCourses, isEnrolled } = store
const userStore = useUserStore()
const { user } = storeToRefs(userStore)
const showCourses = ref<Course[]>([])
const accessibilityFilter = ref<CourseAccessibilityFilter>(DEFAULT_COURSE_ACCESSIBILITY_FILTER)
const isStudent = computed(() => user.value?.role === 'student')
const isTeacher = computed(() => Boolean(user.value && user.value.role !== 'student'))
const filteredCourses = computed(() => {
    if (isStudent.value) return showCourses.value
    return filterCoursesByAccessibility(showCourses.value, accessibilityFilter.value)
})
const accessibilityOptions = computed(() => [
    {
        value: 'active' as const,
        label: 'Активные',
        count: showCourses.value.filter(course => course.accessibility).length,
    },
    {
        value: 'inactive' as const,
        label: 'Неактивные',
        count: showCourses.value.filter(course => !course.accessibility).length,
    },
])

const syncCourseListData = async () => {
    if (courses.value.length == 0) {
        await Promise.all([loadAllCourses(), loadEnrolledCourses()])
    }
        
    showCourses.value = props.enrolledOnly ? courses.value.filter(c => isEnrolled(c.id)) : Array.from(courses.value)
}

const handleCourseEnrollmentRequest = async (courseId: number) => {
    await enrollToCourse(courseId)
    await syncCourseListData()
}

watch(() => route.path, async () => await syncCourseListData(), { immediate: true })
</script>

<template>
    <AppContainer as="section" class="py-6 md:py-12">
        <div class="p-4 md:p-8 rounded-xl border-2 border-course-grid-stroke bg-course-grid">
            <p>> SELECT * FROM learnsql_courses;</p>

            <div class="-mx-4 my-4 md:-mx-8 md:my-8 border-t-2 border-course-grid-stroke"></div>
            <div class="flex flex-wrap items-center justify-between gap-3">
                <p>&emsp;-- Найдено {{ filteredCourses.length }} курса(-ов) ({{ Math.floor(Math.random() * 100) + 50 }} мс)</p>
                <div
                    v-if="isTeacher"
                    class="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label="Фильтр курсов по активности"
                >
                    <button
                        v-for="option in accessibilityOptions"
                        :key="option.value"
                        type="button"
                        class="rounded-lg border-2 border-course-grid-stroke px-3 py-1.5 text-xs transition sm:px-4 sm:py-2 sm:text-sm"
                        :class="accessibilityFilter === option.value
                            ? 'bg-text-main text-course-grid'
                            : 'text-text-main hover:bg-course-card-begin'"
                        :aria-pressed="accessibilityFilter === option.value"
                        @click="accessibilityFilter = option.value"
                    >
                        {{ option.label }} ({{ option.count }})
                    </button>
                </div>
            </div>
            <p
                v-if="isTeacher && filteredCourses.length === 0"
                class="mt-4 text-sm text-text-secondary"
            >
                {{ accessibilityFilter === 'active' ? 'Активных курсов нет.' : 'Неактивных курсов нет.' }}
            </p>

            <div class="mt-4 md:mt-8 grid gap-4 md:gap-8 lg:grid-cols-2">
            <CourseCard
                v-for="c in filteredCourses"
                :course="c"
                :key="c.id"
                :is-enrolled="isEnrolled(c.id)"
                @enroll-course="handleCourseEnrollmentRequest"
            />
            </div>
        </div>
    </AppContainer>
</template>
