import { ElMessage } from 'element-plus'
import type { LoginPayload, LoginResult, UserInfo } from '@/api/auth'
import type { CommentItem, CommentQuery, CommentStatus } from '@/api/comment'
import type { PublicCommentNode, PublicCommentSubmit } from '@/api/publicBlog'
import type { PageResult } from '@/utils/request'

export const DEFAULT_CLOUD_API_URL = 'https://personal-blog-api.whhyy7335.workers.dev'

export const COMMENT_API_BASE_URL = (
  import.meta.env.VITE_COMMENT_API_URL ||
  (import.meta.env.VITE_STATIC_DEMO === 'true' ? DEFAULT_CLOUD_API_URL : '')
).replace(/\/+$/, '')

export const isCloudCommentEnabled = Boolean(COMMENT_API_BASE_URL)

export const VISITOR_TOKEN_KEY = 'blog_visitor_token'
export const VISITOR_USER_KEY = 'blog_visitor_user'
const ADMIN_TOKEN_KEY = 'blog_admin_token'

export interface VisitorUser {
  id: number
  username: string
  email: string
  website: string
  role: string
  created_at: string
}

export interface VisitorAuthResult {
  access_token: string
  token_type: string
  expires_in: number
  user: VisitorUser
}

export interface AdminRegisteredUser {
  id: number
  username: string
  email: string
  website: string
  comment_count: number
  created_at: string
}

interface CloudEnvelope<T> {
  code: number
  message: string
  data: T
}

async function cloudRequest<T>(
  path: string,
  options: RequestInit & { tokenKey?: 'visitor' | 'admin' | 'none'; silentError?: boolean } = {}
): Promise<T> {
  const { tokenKey = 'none', silentError = false, headers: customHeaders, ...fetchOpts } = options
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((customHeaders as Record<string, string>) || {}),
  }

  if (tokenKey === 'visitor') {
    const token = localStorage.getItem(VISITOR_TOKEN_KEY)
    if (token) headers.Authorization = `Bearer ${token}`
  } else if (tokenKey === 'admin') {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY)
    if (token) headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(`${COMMENT_API_BASE_URL}${path}`, {
    ...fetchOpts,
    headers,
  })

  const payload = (await res.json().catch(() => null)) as CloudEnvelope<T> | null
  if (!res.ok || !payload || payload.code !== 0) {
    const msg = payload?.message || `请求失败 (HTTP ${res.status})`
    if (res.status === 401 && tokenKey === 'admin') {
      localStorage.removeItem(ADMIN_TOKEN_KEY)
      localStorage.removeItem('blog_admin_user')
    }
    if (!silentError) {
      ElMessage.error(msg)
    }
    const err = new Error(msg) as Error & { status?: number }
    err.status = res.status
    throw err
  }
  return payload.data
}

/* ---------- Visitor Auth ---------- */

export function visitorRegisterApi(data: {
  username: string
  email: string
  password: string
  website?: string
}) {
  return cloudRequest<VisitorAuthResult>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function visitorLoginApi(data: { identifier: string; password: string }) {
  return cloudRequest<VisitorAuthResult>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function visitorMeApi() {
  return cloudRequest<VisitorUser>('/api/auth/me', {
    method: 'GET',
    tokenKey: 'visitor',
    silentError: true,
  })
}

/* ---------- Public Comments ---------- */

export function cloudListPublicCommentsApi(slug: string) {
  return cloudRequest<PublicCommentNode[]>(
    `/api/articles/${encodeURIComponent(slug)}/comments`,
    { method: 'GET', silentError: true }
  )
}

export function cloudSubmitPublicCommentApi(
  slug: string,
  data: Pick<PublicCommentSubmit, 'parent_id' | 'content'> & { article_title?: string }
) {
  return cloudRequest<{ id: number; status: string }>(
    `/api/articles/${encodeURIComponent(slug)}/comments`,
    {
      method: 'POST',
      tokenKey: 'visitor',
      body: JSON.stringify({
        parent_id: data.parent_id ?? null,
        content: data.content,
        article_title: data.article_title || slug,
      }),
    }
  )
}

/* ---------- Admin Auth & Moderation ---------- */

export function cloudAdminLoginApi(data: LoginPayload) {
  return cloudRequest<LoginResult>('/api/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function cloudAdminMeApi(): UserInfo | null {
  try {
    const raw = localStorage.getItem('blog_admin_user')
    return raw ? (JSON.parse(raw) as UserInfo) : null
  } catch {
    return null
  }
}

export function cloudAdminChangePasswordApi(data: { old_password: string; new_password: string }) {
  return cloudRequest<null>('/api/admin/auth/password', {
    method: 'PUT',
    tokenKey: 'admin',
    body: JSON.stringify(data),
  })
}

export function cloudListAdminCommentsApi(params: CommentQuery) {
  const qs = new URLSearchParams()
  if (params.page) qs.set('page', String(params.page))
  if (params.page_size) qs.set('page_size', String(params.page_size))
  if (params.status) qs.set('status', params.status)
  if (params.keyword) qs.set('keyword', params.keyword)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return cloudRequest<PageResult<CommentItem>>(`/api/admin/comments${suffix}`, {
    method: 'GET',
    tokenKey: 'admin',
  })
}

export function cloudPatchCommentStatusApi(id: number, status: CommentStatus) {
  return cloudRequest<{ id: number; status: CommentStatus }>(`/api/admin/comments/${id}/status`, {
    method: 'PATCH',
    tokenKey: 'admin',
    body: JSON.stringify({ status }),
  })
}

export function cloudBatchCommentStatusApi(ids: number[], status: CommentStatus) {
  return cloudRequest<{ affected: number }>('/api/admin/comments/batch-status', {
    method: 'POST',
    tokenKey: 'admin',
    body: JSON.stringify({ ids, status }),
  })
}

export function cloudReplyCommentApi(id: number, content: string) {
  return cloudRequest<CommentItem>(`/api/admin/comments/${id}/reply`, {
    method: 'POST',
    tokenKey: 'admin',
    body: JSON.stringify({ content }),
  })
}

export function cloudDeleteCommentApi(id: number) {
  return cloudRequest<null>(`/api/admin/comments/${id}`, {
    method: 'DELETE',
    tokenKey: 'admin',
  })
}

export function cloudListAdminUsersApi(params: { page?: number; page_size?: number; keyword?: string }) {
  const qs = new URLSearchParams()
  if (params.page) qs.set('page', String(params.page))
  if (params.page_size) qs.set('page_size', String(params.page_size))
  if (params.keyword) qs.set('keyword', params.keyword)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return cloudRequest<PageResult<AdminRegisteredUser>>(`/api/admin/users${suffix}`, {
    method: 'GET',
    tokenKey: 'admin',
  })
}
