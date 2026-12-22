import request, { type PageResult } from '@/utils/request'
import type { ArticleDetail, ArticleListItem } from '@/api/article'
import type { BloggerStatus, SiteSettings } from '@/api/mediaAndSetting'
import {
  cloudListPublicCommentsApi,
  cloudSubmitPublicCommentApi,
  isCloudCommentEnabled,
} from '@/api/commentCloud'
import {
  getStaticArticle,
  getStaticSiteInfo,
  getStaticStatus,
  listStaticArticles,
  listStaticCategories,
  listStaticComments,
  listStaticTags,
  submitStaticComment,
} from '@/data/staticDemo'

const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true'

export interface PublicCategory {
  id: number
  name: string
  slug: string
  description: string
  article_count: number
}

export interface PublicTag {
  id: number
  name: string
  slug: string
  color: string
  article_count: number
}

export interface PublicCommentNode {
  id: number
  parent_id: number | null
  author_name: string
  author_url: string | null
  content: string
  is_admin: boolean
  created_at: string
  replies: PublicCommentNode[]
}

export interface PublicCommentSubmit {
  parent_id?: number | null
  author_name: string
  author_email: string
  author_url?: string
  content: string
  article_title?: string
}

export interface PublicArticlesQuery {
  page?: number
  page_size?: number
  category_slug?: string
  tag_slug?: string
  keyword?: string
}

export function getPublicSiteInfoApi() {
  if (isStaticDemo) return getStaticSiteInfo()
  return request.get<never, SiteSettings>('/public/site-info')
}

export function getPublicStatusApi() {
  if (isStaticDemo) return getStaticStatus()
  return request.get<never, BloggerStatus>('/public/status')
}

export function listPublicArticlesApi(params: PublicArticlesQuery) {
  if (isStaticDemo) return listStaticArticles(params)
  return request.get<never, PageResult<ArticleListItem>>('/public/articles', { params })
}

export function getPublicArticleApi(slug: string) {
  if (isStaticDemo) return getStaticArticle(slug)
  return request.get<never, ArticleDetail>(`/public/articles/${slug}`)
}

export function listPublicCategoriesApi() {
  if (isStaticDemo) return listStaticCategories()
  return request.get<never, PublicCategory[]>('/public/categories')
}

export function listPublicTagsApi() {
  if (isStaticDemo) return listStaticTags()
  return request.get<never, PublicTag[]>('/public/tags')
}

export function listPublicCommentsApi(slug: string) {
  if (isStaticDemo && isCloudCommentEnabled) return cloudListPublicCommentsApi(slug)
  if (isStaticDemo) return listStaticComments(slug)
  return request.get<never, PublicCommentNode[]>(`/public/articles/${slug}/comments`)
}

export function submitPublicCommentApi(slug: string, data: PublicCommentSubmit) {
  if (isStaticDemo && isCloudCommentEnabled) return cloudSubmitPublicCommentApi(slug, data)
  if (isStaticDemo) return submitStaticComment(slug, data)
  return request.post<never, { id: number; status: string }>(
    `/public/articles/${slug}/comments`,
    data
  )
}
