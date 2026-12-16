export type CourseAccessibilityFilter = 'active' | 'inactive'

export const DEFAULT_COURSE_ACCESSIBILITY_FILTER: CourseAccessibilityFilter = 'active'

export function filterCoursesByAccessibility<T extends { accessibility: boolean }>(
    courses: T[],
    filter: CourseAccessibilityFilter,
): T[] {
    return courses.filter(course => course.accessibility === (filter === 'active'))
}
