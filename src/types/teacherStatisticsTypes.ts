export interface TeacherStudentGroup {
    id: number
    title: string
    period: string
    university: { id: number; name: string } | null
}

export interface TeacherStudentCourse {
    id: number
    title: string
}

export interface TeacherStudentStatisticsItem {
    id: number
    user_id: number
    username: string
    first_name: string
    last_name: string
    email: string
    group: TeacherStudentGroup | null
    course: TeacherStudentCourse
    date_start: string
    date_finish: string | null
    is_completed: boolean
    total_tasks: number
    completed_tasks: number
    pending_tasks: number
    completion_rate: number
    attempts_count: number
    successful_attempts_count: number
    attempt_success_rate: number
    last_activity_at: string | null
    profile_url: string
}

export interface TeacherStudentsStatisticsParams {
    course?: number
    period?: string
    group?: number
    group_title?: string
    university?: number
    is_completed?: boolean
    search?: string
    page?: number
    page_size?: number
    started_after?: string
    started_before?: string
    ordering?: string
}

export interface PaginatedTeacherStudentsStatistics {
    count: number
    next: string | null
    previous: string | null
    results: TeacherStudentStatisticsItem[]
}
