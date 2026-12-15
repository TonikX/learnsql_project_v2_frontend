export interface CourseProgressResponse {
    course: {
        id: number | string
        title?: string | null
    }
    overall: {
        total_tasks?: number | null
        completed_tasks?: number | null
        pending_tasks?: number | null
        completion_rate?: number | null
    }
}

export interface CourseGroupLeaderboardEntry {
    user_id: number
    username: string
    first_name: string
    last_name: string
    total_tasks: number
    completed_tasks: number
    completion_rate: number
}

export interface CourseGroupStatsResponse {
    tabs: {
        group: {
            scope: { type: string; id?: number | null; title?: string | null } | null
            members_count: number
            leaderboard: CourseGroupLeaderboardEntry[]
        }
        all_participants: {
            scope: { type: string; course_id: number; course_title: string } | null
            members_count: number
            leaderboard: CourseGroupLeaderboardEntry[]
        }
    }
}

export interface CourseProgressCard {
    courseId: number | string
    title: string
    completedTasks: number
    totalTasks: number
    pendingTasks: number
    completionPercent: number
    completionRate: number
    isCompleted: boolean
}
