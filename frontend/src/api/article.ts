import request, { PageResult } from '@/utils/request'

export type ArticleStatus = 'draft' | 'published' | 'trashed'
export type BatchArticleAction = 'publish' | 'draft' | 'trash' | 'restore' | 'delete'

export interface ArticleListItem {
  id: number
  title: string
  slug: string
  summary: string
  cover_image: string | null
  status: ArticleStatus
  is_pinned: boolean
  is_featured: boolean
  allow_comment: boolean
  view_count: number
  comment_count: number
  category: { id: number; name: string; slug: string } | null
  tags: { id: number; name: string; slug: string; color: string }[]
  published_at: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface ArticleDetail extends ArticleListItem {
  content: string
  author_id: number
  category_id: number | null
  tag_ids: number[]
}

export interface ArticlePayload {
  title: string
  slug: string
  summary: string
  content: string
  cover_image: string | null
  category_id: number | null
  tag_ids: number[]
  status: 'draft' | 'published'
  is_pinned: boolean
  is_featured: boolean
  allow_comment: boolean
  published_at?: string | null
}

export interface ArticleQuery {
  page?: number
  page_size?: number
  keyword?: string
  status?: ArticleStatus | ''
  category_id?: number | null
  tag_id?: number | null
  sort_by?: 'created_at' | 'published_at' | 'view_count' | 'updated_at'
  sort_order?: 'asc' | 'desc'
}

export function listArticlesApi(params: ArticleQuery) {
  return request.get<never, PageResult<ArticleListItem>>('/admin/articles', { params })
}

export function getArticleApi(id: number) {
  return request.get<never, ArticleDetail>(`/admin/articles/${id}`)
}

export function createArticleApi(data: ArticlePayload) {
  return request.post<never, ArticleDetail>('/admin/articles', data)
}

export function updateArticleApi(id: number, data: ArticlePayload) {
  return request.put<never, ArticleDetail>(`/admin/articles/${id}`, data)
}

export function patchArticleStatusApi(id: number, status: ArticleStatus) {
  return request.patch<never, { id: number; status: ArticleStatus }>(`/admin/articles/${id}/status`, {
    status,
  })
}

export function batchArticlesApi(ids: number[], action: BatchArticleAction) {
  return request.post<never, { affected: number }>('/admin/articles/batch', { ids, action })
}

export function deleteArticleApi(id: number) {
  return request.delete<never, null>(`/admin/articles/${id}`)
}
