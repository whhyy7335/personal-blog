import request, { PageResult } from '@/utils/request'
import {
  cloudBatchCommentStatusApi,
  cloudDeleteCommentApi,
  cloudListAdminCommentsApi,
  cloudPatchCommentStatusApi,
  cloudReplyCommentApi,
  isCloudCommentEnabled,
} from '@/api/commentCloud'
import {
  staticBatchCommentStatus,
  staticDeleteComment,
  staticListAdminComments,
  staticPatchCommentStatus,
  staticReplyComment,
} from '@/data/staticDemo'

const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true'

export type CommentStatus = 'pending' | 'approved' | 'rejected' | 'spam'

export interface CommentItem {
  id: number
  article_id: number
  article_title: string
  article_slug: string
  parent_id: number | null
  author_name: string
  author_email: string
  author_url: string | null
  content: string
  ip_address: string | null
  status: CommentStatus
  is_admin: boolean
  created_at: string
}

export interface CommentQuery {
  page?: number
  page_size?: number
  status?: CommentStatus | ''
  article_id?: number | null
  keyword?: string
}

export function listCommentsApi(params: CommentQuery) {
  if (isStaticDemo && isCloudCommentEnabled) return cloudListAdminCommentsApi(params)
  if (isStaticDemo) return staticListAdminComments(params)
  return request.get<never, PageResult<CommentItem>>('/admin/comments', { params })
}

export function patchCommentStatusApi(id: number, status: CommentStatus) {
  if (isStaticDemo && isCloudCommentEnabled) return cloudPatchCommentStatusApi(id, status)
  if (isStaticDemo) return staticPatchCommentStatus(id, status)
  return request.patch<never, { id: number; status: CommentStatus }>(`/admin/comments/${id}/status`, {
    status,
  })
}

export function batchCommentStatusApi(ids: number[], status: CommentStatus) {
  if (isStaticDemo && isCloudCommentEnabled) return cloudBatchCommentStatusApi(ids, status)
  if (isStaticDemo) return staticBatchCommentStatus(ids, status)
  return request.post<never, { affected: number }>('/admin/comments/batch-status', { ids, status })
}

export function replyCommentApi(id: number, content: string) {
  if (isStaticDemo && isCloudCommentEnabled) return cloudReplyCommentApi(id, content)
  if (isStaticDemo) return staticReplyComment(id, content)
  return request.post<never, CommentItem>(`/admin/comments/${id}/reply`, { content })
}

export function deleteCommentApi(id: number) {
  if (isStaticDemo && isCloudCommentEnabled) return cloudDeleteCommentApi(id)
  if (isStaticDemo) return staticDeleteComment(id)
  return request.delete<never, null>(`/admin/comments/${id}`)
}
