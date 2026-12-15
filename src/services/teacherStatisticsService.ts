import apiClient from '@/api/client'
import type {
    PaginatedTeacherStudentsStatistics,
    TeacherStudentsStatisticsParams,
} from '@/types/teacherStatisticsTypes'

export const teacherStatisticsService = {
    async getStudentsStatistics(
        params: TeacherStudentsStatisticsParams
    ): Promise<PaginatedTeacherStudentsStatistics> {
        const response = await apiClient.get<PaginatedTeacherStudentsStatistics>(
            '/api/teacher/students-statistics/',
            { params }
        )
        return response.data
    },
}
