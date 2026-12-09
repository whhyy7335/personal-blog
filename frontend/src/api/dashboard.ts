import request from '@/utils/request'
import { staticGetDashboardStats } from '@/data/staticDemo'

const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true'

export interface DashboardStats {
  kpi: {
    published_count: number
    draft_count: number
    category_count: number
    tag_count: number
    pending_comment_count: number
    total_views: number
  }
  trends: {
    dates: string[]
    publish_counts: number[]
    view_counts: number[]
  }
  pending_comments: {
    id: number
    author_name: string
    content: string
    article_id: number
    article_title: string
    created_at: string
  }[]
  recent_drafts: {
    id: number
    title: string
    updated_at: string
  }[]
}

export function getDashboardStatsApi(days: 7 | 30 = 7) {
  if (isStaticDemo) return staticGetDashboardStats(days)
  return request.get<never, DashboardStats>('/admin/dashboard/stats', { params: { days } })
}
