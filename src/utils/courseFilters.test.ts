import { expect, it } from 'vitest'
import {
    DEFAULT_COURSE_ACCESSIBILITY_FILTER,
    filterCoursesByAccessibility,
    type CourseAccessibilityFilter,
} from './courseFilters'

const courses = [
    { id: 1, accessibility: true },
    { id: 2, accessibility: false },
    { id: 3, accessibility: true },
]

it('shows only active courses by default', () => {
    expect(DEFAULT_COURSE_ACCESSIBILITY_FILTER).toBe('active')
    expect(filterCoursesByAccessibility(courses, DEFAULT_COURSE_ACCESSIBILITY_FILTER).map(course => course.id))
        .toEqual([1, 3])
})

it('filters inactive courses and preserves the original order', () => {
    const filter: CourseAccessibilityFilter = 'inactive'
    expect(filterCoursesByAccessibility(courses, filter).map(course => course.id)).toEqual([2])
})
