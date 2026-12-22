import { ElMessage } from 'element-plus'
import type {
  ArticleDetail,
  ArticleListItem,
  ArticlePayload,
  ArticleQuery,
  ArticleStatus,
  BatchArticleAction,
} from '@/api/article'
import type { LoginPayload, LoginResult, UserInfo } from '@/api/auth'
import type { CommentItem, CommentQuery, CommentStatus } from '@/api/comment'
import type { DashboardStats } from '@/api/dashboard'
import type { BloggerStatus, MediaItem, SiteSettings } from '@/api/mediaAndSetting'
import type {
  PublicArticlesQuery,
  PublicCategory,
  PublicCommentNode,
  PublicCommentSubmit,
  PublicTag,
} from '@/api/publicBlog'
import type { CategoryForm, CategoryItem, TagForm, TagItem } from '@/api/taxonomy'
import bundledSiteData from '@/data/siteData.json'
import { getGitHubSyncConfig, pushSnapshotToGitHub } from '@/utils/githubSync'
import type { PageResult } from '@/utils/request'

const baseUrl = import.meta.env.BASE_URL
const CONTENT_CACHE_KEY = 'personal_blog_site_data_cache_v1'
const AUTH_STATE_KEY = 'personal_blog_admin_auth_v1'

export interface SiteDataSnapshot {
  generated_at: string
  siteInfo: SiteSettings
  categories: Omit<CategoryItem, 'article_count'>[]
  tags: Omit<TagItem, 'article_count'>[]
  articles: ArticleDetail[]
  comments: CommentItem[]
  media: MediaItem[]
  nextId: number
}

interface AdminAuthState {
  adminPassword: string
  user: UserInfo
}

function nowIso(): string {
  return new Date().toISOString()
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T
}

function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) return ''
  const trimmed = url.trim()
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed
  }
  if (trimmed.startsWith(baseUrl)) {
    return trimmed
  }
  const clean = trimmed.replace(/^\/personal-blog\//, '').replace(/^\/+/, '')
  return `${baseUrl}${clean}`
}

function toPortableAssetUrl(url: string | null | undefined): string {
  if (!url) return ''
  const trimmed = url.trim()
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed
  }
  if (baseUrl !== '/' && trimmed.startsWith(baseUrl)) {
    return trimmed.slice(baseUrl.length)
  }
  return trimmed.replace(/^\/personal-blog\//, '').replace(/^\/+/, '')
}

function normalizeRuntimeSnapshot(raw: SiteDataSnapshot): SiteDataSnapshot {
  const copy = deepClone(raw)
  copy.siteInfo.site_logo = resolveAssetUrl(copy.siteInfo.site_logo)
  copy.siteInfo.site_favicon = resolveAssetUrl(copy.siteInfo.site_favicon)
  copy.siteInfo.blogger_avatar = resolveAssetUrl(copy.siteInfo.blogger_avatar)
  for (const art of copy.articles) {
    art.cover_image = art.cover_image ? resolveAssetUrl(art.cover_image) : ''
  }
  for (const m of copy.media) {
    m.url = resolveAssetUrl(m.url)
  }
  return copy
}

export function buildPortableSnapshot(state: SiteDataSnapshot): SiteDataSnapshot {
  const snap = deepClone(state)
  snap.siteInfo.site_logo = toPortableAssetUrl(snap.siteInfo.site_logo)
  snap.siteInfo.site_favicon = toPortableAssetUrl(snap.siteInfo.site_favicon)
  snap.siteInfo.blogger_avatar = toPortableAssetUrl(snap.siteInfo.blogger_avatar)
  for (const art of snap.articles) {
    art.cover_image = art.cover_image ? toPortableAssetUrl(art.cover_image) : ''
  }
  for (const cmt of snap.comments) {
    cmt.author_email = ''
    cmt.ip_address = null
  }
  for (const m of snap.media) {
    m.url = toPortableAssetUrl(m.url)
  }
  return snap
}

function loadAuthState(): AdminAuthState {
  const fallback: AdminAuthState = {
    adminPassword: '000000',
    user: {
      id: 1,
      username: 'whhyy7335',
      email: 'admin@example.com',
      nickname: 'whhyy7335',
      avatar: null,
      bio: '热爱技术、记录成长的独立开发者。',
      role: 'admin',
      is_active: 1,
      last_login_at: '2026-12-09T10:00:00Z',
      created_at: '2026-12-01T08:00:00Z',
    },
  }
  try {
    const raw = localStorage.getItem(AUTH_STATE_KEY)
    if (raw) {
      return JSON.parse(raw) as AdminAuthState
    }
  } catch {
    // ignore storage read error
  }
  return fallback
}

function saveAuthState(auth: AdminAuthState) {
  try {
    localStorage.setItem(AUTH_STATE_KEY, JSON.stringify(auth))
  } catch {
    // ignore storage quota error
  }
}

function getBundledSnapshot(): SiteDataSnapshot {
  return bundledSiteData as unknown as SiteDataSnapshot
}

function loadContentState(): SiteDataSnapshot {
  const bundled = getBundledSnapshot()
  try {
    const raw = localStorage.getItem(CONTENT_CACHE_KEY)
    if (raw) {
      const cached = JSON.parse(raw) as SiteDataSnapshot
      if (cached?.generated_at && cached.generated_at > bundled.generated_at) {
        return normalizeRuntimeSnapshot(cached)
      }
    }
  } catch {
    // ignore storage read error
  }
  return normalizeRuntimeSnapshot(bundled)
}

function saveContentState(
  state: SiteDataSnapshot,
  syncOptions?: { reason: string; promptIfMissingToken?: boolean }
) {
  state.generated_at = nowIso()
  const portable = buildPortableSnapshot(state)
  try {
    localStorage.setItem(CONTENT_CACHE_KEY, JSON.stringify(portable))
  } catch {
    // ignore storage quota error
  }

  if (syncOptions) {
    const cfg = getGitHubSyncConfig()
    if (cfg.autoDeploy) {
      void pushSnapshotToGitHub(portable, `chore(content): ${syncOptions.reason}`, {
        promptIfMissingToken: syncOptions.promptIfMissingToken ?? true,
      })
    }
  }
}

export function getPortableSiteDataSnapshot(): SiteDataSnapshot {
  const state = loadContentState()
  state.generated_at = nowIso()
  return buildPortableSnapshot(state)
}

function fail(message: string): never {
  ElMessage.error(message)
  throw new Error(message)
}

function hydrateArticle(state: SiteDataSnapshot, art: ArticleDetail): ArticleDetail {
  const cat = state.categories.find((c) => c.id === art.category_id) || null
  const tags = state.tags
    .filter((t) => art.tag_ids.includes(t.id))
    .map((t) => ({ id: t.id, name: t.name, slug: t.slug, color: t.color }))
  const commentCount = state.comments.filter(
    (c) => c.article_id === art.id && c.status === 'approved'
  ).length

  return {
    ...deepClone(art),
    cover_image: art.cover_image ? resolveAssetUrl(art.cover_image) : '',
    category: cat ? { id: cat.id, name: cat.name, slug: cat.slug } : null,
    tags,
    comment_count: commentCount,
  }
}

function toListItem(art: ArticleDetail): ArticleListItem {
  const { content: _c, author_id: _a, category_id: _cid, tag_ids: _tids, ...rest } = art
  return rest
}

function buildPublicCommentTree(comments: CommentItem[], articleId: number): PublicCommentNode[] {
  const approved = comments.filter((c) => c.article_id === articleId && c.status === 'approved')
  const map = new Map<number, PublicCommentNode>()
  const roots: PublicCommentNode[] = []

  for (const item of approved) {
    map.set(item.id, {
      id: item.id,
      parent_id: item.parent_id,
      author_name: item.author_name,
      author_url: item.author_url || '',
      content: item.content,
      is_admin: item.is_admin,
      created_at: item.created_at,
      replies: [],
    })
  }

  for (const item of approved) {
    const node = map.get(item.id)!
    if (item.parent_id && map.has(item.parent_id)) {
      map.get(item.parent_id)!.replies.push(node)
    } else {
      roots.push(node)
    }
  }
  return roots
}

/* ---------- Auth & Health ---------- */

export async function staticLogin(payload: LoginPayload): Promise<LoginResult> {
  const auth = loadAuthState()
  const username = payload.username.trim()
  const validUser = username === auth.user.username || username === auth.user.email
  if (!validUser || payload.password !== auth.adminPassword) {
    fail('用户名或密码错误')
  }
  auth.user.last_login_at = nowIso()
  saveAuthState(auth)
  return {
    access_token: 'static-demo-jwt-token',
    token_type: 'bearer',
    expires_in: 86400,
    user: deepClone(auth.user),
  }
}

export async function staticGetMe(): Promise<UserInfo> {
  const token = localStorage.getItem('blog_admin_token')
  if (!token) {
    fail('登录已过期，请重新登录')
  }
  const auth = loadAuthState()
  return deepClone(auth.user)
}

export async function staticChangePassword(data: {
  old_password: string
  new_password: string
}): Promise<null> {
  const auth = loadAuthState()
  if (data.old_password !== auth.adminPassword) {
    fail('原密码不正确')
  }
  auth.adminPassword = data.new_password
  saveAuthState(auth)
  return null
}

export async function staticHealthCheck(): Promise<{ status: string; database: string }> {
  return { status: 'ok', database: 'github-git-backed' }
}

/* ---------- Dashboard ---------- */

export async function staticGetDashboardStats(days: 7 | 30 = 7): Promise<DashboardStats> {
  const state = loadContentState()
  const activeArticles = state.articles.filter((a) => a.status !== 'trashed')
  const published = activeArticles.filter((a) => a.status === 'published')
  const drafts = activeArticles.filter((a) => a.status === 'draft')
  const pendingComments = state.comments.filter((c) => c.status === 'pending')

  const dates: string[] = []
  const publishCounts: number[] = []
  const viewCounts: number[] = []
  const today = new Date()

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    const label = d.toISOString().slice(0, 10)
    dates.push(label)
    publishCounts.push(published.filter((a) => (a.published_at || '').startsWith(label)).length)
    viewCounts.push(18 + ((i * 7 + published.length * 5) % 45))
  }

  return {
    kpi: {
      published_count: published.length,
      draft_count: drafts.length,
      category_count: state.categories.length,
      tag_count: state.tags.length,
      pending_comment_count: pendingComments.length,
      total_views: activeArticles.reduce((sum, a) => sum + a.view_count, 0),
    },
    trends: {
      dates,
      publish_counts: publishCounts,
      view_counts: viewCounts,
    },
    pending_comments: pendingComments.slice(0, 6).map((c) => ({
      id: c.id,
      author_name: c.author_name,
      content: c.content,
      article_id: c.article_id,
      article_title: c.article_title,
      created_at: c.created_at,
    })),
    recent_drafts: drafts.slice(0, 6).map((d) => ({
      id: d.id,
      title: d.title,
      updated_at: d.updated_at,
    })),
  }
}

/* ---------- Admin Articles ---------- */

export async function staticListArticles(params: ArticleQuery): Promise<PageResult<ArticleListItem>> {
  const state = loadContentState()
  let items = state.articles.map((a) => hydrateArticle(state, a))

  if (params.status) {
    items = items.filter((a) => a.status === params.status)
  } else {
    items = items.filter((a) => a.status !== 'trashed')
  }
  if (params.category_id) {
    items = items.filter((a) => a.category_id === params.category_id)
  }
  if (params.tag_id) {
    items = items.filter((a) => a.tag_ids.includes(params.tag_id!))
  }
  if (params.keyword) {
    const q = params.keyword.trim().toLowerCase()
    items = items.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q)
    )
  }

  const sortBy = params.sort_by || 'created_at'
  const factor = params.sort_order === 'asc' ? 1 : -1
  items.sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1
    const va = a[sortBy] ?? ''
    const vb = b[sortBy] ?? ''
    if (va < vb) return -1 * factor
    if (va > vb) return 1 * factor
    return 0
  })

  const page = Math.max(1, params.page || 1)
  const pageSize = Math.max(1, params.page_size || 10)
  const start = (page - 1) * pageSize

  return {
    items: items.slice(start, start + pageSize).map(toListItem),
    total: items.length,
    page,
    page_size: pageSize,
  }
}

export async function staticGetAdminArticle(id: number): Promise<ArticleDetail> {
  const state = loadContentState()
  const found = state.articles.find((a) => a.id === id)
  if (!found) fail('文章不存在')
  return hydrateArticle(state, found)
}

export async function staticCreateArticle(data: ArticlePayload): Promise<ArticleDetail> {
  const state = loadContentState()
  const auth = loadAuthState()
  const now = nowIso()
  const slug = data.slug.trim() || `post-${state.nextId}`
  if (state.articles.some((a) => a.slug === slug)) {
    fail('文章别名 (slug) 已存在')
  }

  const created: ArticleDetail = {
    id: state.nextId++,
    title: data.title.trim(),
    slug,
    summary: data.summary,
    content: data.content,
    cover_image: data.cover_image,
    status: data.status,
    is_pinned: data.is_pinned,
    is_featured: data.is_featured,
    allow_comment: data.allow_comment,
    view_count: 0,
    comment_count: 0,
    author_id: auth.user.id,
    category_id: data.category_id,
    category: null,
    tag_ids: [...data.tag_ids],
    tags: [],
    published_at: data.status === 'published' ? data.published_at || now : null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  }
  state.articles.unshift(created)
  saveContentState(
    state,
    data.status === 'published' ? { reason: `发布文章《${created.title}》` } : undefined
  )
  return hydrateArticle(state, created)
}

export async function staticUpdateArticle(id: number, data: ArticlePayload): Promise<ArticleDetail> {
  const state = loadContentState()
  const target = state.articles.find((a) => a.id === id)
  if (!target) fail('文章不存在')

  const slug = data.slug.trim() || target.slug
  if (state.articles.some((a) => a.id !== id && a.slug === slug)) {
    fail('文章别名 (slug) 已被占用')
  }

  const wasPublished = target.status === 'published'
  const now = nowIso()
  target.title = data.title.trim()
  target.slug = slug
  target.summary = data.summary
  target.content = data.content
  target.cover_image = data.cover_image
  target.category_id = data.category_id
  target.tag_ids = [...data.tag_ids]
  target.status = data.status
  target.is_pinned = data.is_pinned
  target.is_featured = data.is_featured
  target.allow_comment = data.allow_comment
  if (data.status === 'published' && !target.published_at) {
    target.published_at = data.published_at || now
  }
  target.updated_at = now
  saveContentState(
    state,
    wasPublished || data.status === 'published'
      ? { reason: `更新文章《${target.title}》` }
      : undefined
  )
  return hydrateArticle(state, target)
}

export async function staticPatchArticleStatus(
  id: number,
  status: ArticleStatus
): Promise<{ id: number; status: ArticleStatus }> {
  const state = loadContentState()
  const target = state.articles.find((a) => a.id === id)
  if (!target) fail('文章不存在')

  const wasPublished = target.status === 'published'
  const now = nowIso()
  target.status = status
  target.deleted_at = status === 'trashed' ? now : null
  if (status === 'published' && !target.published_at) {
    target.published_at = now
  }
  target.updated_at = now
  saveContentState(
    state,
    wasPublished || status === 'published'
      ? { reason: `变更文章《${target.title}》状态为 ${status}` }
      : undefined
  )
  return { id, status }
}

export async function staticBatchArticles(
  ids: number[],
  action: BatchArticleAction
): Promise<{ affected: number }> {
  const state = loadContentState()
  const now = nowIso()
  let affected = 0

  if (action === 'delete') {
    const before = state.articles.length
    state.articles = state.articles.filter((a) => !ids.includes(a.id))
    state.comments = state.comments.filter((c) => !ids.includes(c.article_id))
    affected = before - state.articles.length
  } else {
    for (const art of state.articles) {
      if (!ids.includes(art.id)) continue
      affected += 1
      if (action === 'publish') {
        art.status = 'published'
        art.deleted_at = null
        art.published_at = art.published_at || now
      } else if (action === 'draft' || action === 'restore') {
        art.status = 'draft'
        art.deleted_at = null
      } else if (action === 'trash') {
        art.status = 'trashed'
        art.deleted_at = now
      }
      art.updated_at = now
    }
  }
  saveContentState(state, { reason: `批量操作文章 (${action})` })
  return { affected }
}

export async function staticDeleteArticle(id: number): Promise<null> {
  const state = loadContentState()
  const target = state.articles.find((a) => a.id === id)
  state.articles = state.articles.filter((a) => a.id !== id)
  state.comments = state.comments.filter((c) => c.article_id !== id)
  saveContentState(state, { reason: `删除文章《${target?.title || id}》` })
  return null
}

/* ---------- Categories & Tags ---------- */

export async function staticListAdminCategories(): Promise<CategoryItem[]> {
  const state = loadContentState()
  return [...state.categories]
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
    .map((cat) => ({
      ...deepClone(cat),
      article_count: state.articles.filter(
        (a) => a.category_id === cat.id && a.status !== 'trashed'
      ).length,
    }))
}

export async function staticCreateCategory(data: CategoryForm): Promise<CategoryItem> {
  const state = loadContentState()
  if (state.categories.some((c) => c.slug === data.slug.trim())) {
    fail('分类别名已存在')
  }
  const now = nowIso()
  const item = {
    id: state.nextId++,
    name: data.name.trim(),
    slug: data.slug.trim(),
    description: data.description,
    sort_order: data.sort_order ?? 0,
    created_at: now,
    updated_at: now,
  }
  state.categories.push(item)
  saveContentState(state, { reason: `新增分类「${item.name}」` })
  return { ...deepClone(item), article_count: 0 }
}

export async function staticUpdateCategory(id: number, data: CategoryForm): Promise<CategoryItem> {
  const state = loadContentState()
  const item = state.categories.find((c) => c.id === id)
  if (!item) fail('分类不存在')
  if (state.categories.some((c) => c.id !== id && c.slug === data.slug.trim())) {
    fail('分类别名已被占用')
  }
  item.name = data.name.trim()
  item.slug = data.slug.trim()
  item.description = data.description
  item.sort_order = data.sort_order ?? item.sort_order
  item.updated_at = nowIso()
  saveContentState(state, { reason: `更新分类「${item.name}」` })
  return {
    ...deepClone(item),
    article_count: state.articles.filter((a) => a.category_id === id && a.status !== 'trashed')
      .length,
  }
}

export async function staticDeleteCategory(id: number, reassignToDefault = false): Promise<null> {
  const state = loadContentState()
  const usedCount = state.articles.filter((a) => a.category_id === id).length
  if (usedCount > 0 && !reassignToDefault) {
    fail('该分类下仍有文章，请确认转移后删除')
  }
  const fallback = state.categories.find((c) => c.id !== id) || null
  for (const art of state.articles) {
    if (art.category_id === id) {
      art.category_id = fallback ? fallback.id : null
    }
  }
  state.categories = state.categories.filter((c) => c.id !== id)
  saveContentState(state, { reason: '删除分类' })
  return null
}

export async function staticListAdminTags(keyword?: string): Promise<TagItem[]> {
  const state = loadContentState()
  const q = (keyword || '').trim().toLowerCase()
  return state.tags
    .filter((t) => !q || t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q))
    .map((tag) => ({
      ...deepClone(tag),
      article_count: state.articles.filter(
        (a) => a.tag_ids.includes(tag.id) && a.status !== 'trashed'
      ).length,
    }))
}

export async function staticCreateTag(data: TagForm): Promise<TagItem> {
  const state = loadContentState()
  if (state.tags.some((t) => t.slug === data.slug.trim())) {
    fail('标签别名已存在')
  }
  const tag = {
    id: state.nextId++,
    name: data.name.trim(),
    slug: data.slug.trim(),
    color: data.color || '#9c4353',
    created_at: nowIso(),
  }
  state.tags.push(tag)
  saveContentState(state, { reason: `新增标签「${tag.name}」` })
  return { ...deepClone(tag), article_count: 0 }
}

export async function staticUpdateTag(id: number, data: TagForm): Promise<TagItem> {
  const state = loadContentState()
  const tag = state.tags.find((t) => t.id === id)
  if (!tag) fail('标签不存在')
  if (state.tags.some((t) => t.id !== id && t.slug === data.slug.trim())) {
    fail('标签别名已被占用')
  }
  tag.name = data.name.trim()
  tag.slug = data.slug.trim()
  tag.color = data.color || tag.color
  saveContentState(state, { reason: `更新标签「${tag.name}」` })
  return {
    ...deepClone(tag),
    article_count: state.articles.filter((a) => a.tag_ids.includes(id) && a.status !== 'trashed')
      .length,
  }
}

export async function staticDeleteTag(id: number): Promise<null> {
  const state = loadContentState()
  for (const art of state.articles) {
    art.tag_ids = art.tag_ids.filter((tid) => tid !== id)
  }
  state.tags = state.tags.filter((t) => t.id !== id)
  saveContentState(state, { reason: '删除标签' })
  return null
}

/* ---------- Admin Comments ---------- */

export async function staticListAdminComments(
  params: CommentQuery
): Promise<PageResult<CommentItem>> {
  const state = loadContentState()
  let list = [...state.comments]
  if (params.status) {
    list = list.filter((c) => c.status === params.status)
  }
  if (params.article_id) {
    list = list.filter((c) => c.article_id === params.article_id)
  }
  if (params.keyword) {
    const q = params.keyword.trim().toLowerCase()
    list = list.filter(
      (c) =>
        c.content.toLowerCase().includes(q) ||
        c.author_name.toLowerCase().includes(q) ||
        c.article_title.toLowerCase().includes(q)
    )
  }
  list.sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
  const page = Math.max(1, params.page || 1)
  const pageSize = Math.max(1, params.page_size || 10)
  const start = (page - 1) * pageSize

  return {
    items: deepClone(list.slice(start, start + pageSize)),
    total: list.length,
    page,
    page_size: pageSize,
  }
}

export async function staticPatchCommentStatus(
  id: number,
  status: CommentStatus
): Promise<{ id: number; status: CommentStatus }> {
  const state = loadContentState()
  const cmt = state.comments.find((c) => c.id === id)
  if (!cmt) fail('评论不存在')
  cmt.status = status
  saveContentState(state, { reason: `审核评论 #${id} (${status})` })
  return { id, status }
}

export async function staticBatchCommentStatus(
  ids: number[],
  status: CommentStatus
): Promise<{ affected: number }> {
  const state = loadContentState()
  let affected = 0
  for (const cmt of state.comments) {
    if (ids.includes(cmt.id)) {
      cmt.status = status
      affected += 1
    }
  }
  saveContentState(state, { reason: `批量审核评论 (${status})` })
  return { affected }
}

export async function staticReplyComment(id: number, content: string): Promise<CommentItem> {
  const state = loadContentState()
  const auth = loadAuthState()
  const parent = state.comments.find((c) => c.id === id)
  if (!parent) fail('原评论不存在')
  const reply: CommentItem = {
    id: state.nextId++,
    article_id: parent.article_id,
    article_title: parent.article_title,
    article_slug: parent.article_slug,
    parent_id: parent.id,
    author_name: auth.user.nickname || auth.user.username,
    author_email: '',
    author_url: state.siteInfo.social_links.github || null,
    content: content.trim(),
    ip_address: null,
    status: 'approved',
    is_admin: true,
    created_at: nowIso(),
  }
  state.comments.push(reply)
  saveContentState(state, { reason: `回复评论 #${id}` })
  return deepClone(reply)
}

export async function staticDeleteComment(id: number): Promise<null> {
  const state = loadContentState()
  state.comments = state.comments.filter((c) => c.id !== id && c.parent_id !== id)
  saveContentState(state, { reason: `删除评论 #${id}` })
  return null
}

/* ---------- Media, Settings & Backups ---------- */

export async function staticListMedia(page = 1, page_size = 20): Promise<PageResult<MediaItem>> {
  const state = loadContentState()
  const start = (Math.max(1, page) - 1) * Math.max(1, page_size)
  return {
    items: deepClone(state.media.slice(start, start + page_size)),
    total: state.media.length,
    page,
    page_size,
  }
}

export async function staticUploadMedia(file: File): Promise<MediaItem> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('读取文件失败'))
    reader.readAsDataURL(file)
  })
  const state = loadContentState()
  const auth = loadAuthState()
  const item: MediaItem = {
    id: state.nextId++,
    uploader_id: auth.user.id,
    original_name: file.name,
    filename: file.name,
    file_path: `uploads/${file.name}`,
    url: dataUrl,
    mime_type: file.type || 'application/octet-stream',
    size: file.size,
    created_at: nowIso(),
  }
  state.media.unshift(item)
  saveContentState(state)
  return deepClone(item)
}

export async function staticDeleteMedia(id: number, force = false): Promise<null> {
  const state = loadContentState()
  const item = state.media.find((m) => m.id === id)
  if (!item) fail('媒体文件不存在')
  const referenced = state.articles.some(
    (a) => a.cover_image === item.url || a.content.includes(item.url)
  )
  if (referenced && !force) {
    fail('该媒体文件正被文章引用，请确认强制删除')
  }
  state.media = state.media.filter((m) => m.id !== id)
  saveContentState(state)
  return null
}

export async function staticGetSettings(): Promise<SiteSettings> {
  const state = loadContentState()
  return deepClone(state.siteInfo)
}

export async function staticUpdateSettings(data: SiteSettings): Promise<SiteSettings> {
  const state = loadContentState()
  const incoming = deepClone(data)
  state.siteInfo = {
    ...incoming,
    blogger_status: state.siteInfo.blogger_status || incoming.blogger_status,
  }
  saveContentState(state, { reason: '更新站点系统设置' })
  return deepClone(state.siteInfo)
}

export async function staticUpdateBloggerStatus(data: BloggerStatus): Promise<BloggerStatus> {
  const state = loadContentState()
  state.siteInfo.blogger_status = {
    ...deepClone(data),
    updated_at: nowIso(),
  }
  saveContentState(state, {
    reason: `更新此刻状态：${data.label || data.state}`,
  })
  return deepClone(state.siteInfo.blogger_status)
}

function triggerClientDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export async function staticDownloadDbBackup(): Promise<void> {
  const state = getPortableSiteDataSnapshot()
  triggerClientDownload(
    'siteData.backup.json',
    JSON.stringify(state, null, 2),
    'application/json;charset=utf-8'
  )
  ElMessage.success('已导出当前站点 JSON 数据快照')
}

export async function staticDownloadMarkdownBackup(): Promise<void> {
  const state = loadContentState()
  const mdBundle = state.articles
    .filter((a) => a.status !== 'trashed')
    .map(
      (a) =>
        `---\ntitle: ${a.title}\nslug: ${a.slug}\nstatus: ${a.status}\npublished_at: ${a.published_at || ''}\n---\n\n${a.content}\n`
    )
    .join('\n\n<!-- ===================================== -->\n\n')
  triggerClientDownload('blog_articles_export.md', mdBundle, 'text/markdown;charset=utf-8')
  ElMessage.success('已导出文章 Markdown 合集')
}

/* ---------- Public Blog ---------- */

export async function getStaticSiteInfo(): Promise<SiteSettings> {
  const state = loadContentState()
  return deepClone(state.siteInfo)
}

export async function getStaticStatus(): Promise<BloggerStatus> {
  const state = loadContentState()
  return deepClone(state.siteInfo.blogger_status)
}

export async function listStaticArticles(
  params: PublicArticlesQuery
): Promise<PageResult<ArticleListItem>> {
  const state = loadContentState()
  let filtered = state.articles
    .filter((a) => a.status === 'published')
    .map((a) => hydrateArticle(state, a))

  filtered.sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1
    const pa = a.published_at || a.created_at
    const pb = b.published_at || b.created_at
    return pa < pb ? 1 : -1
  })

  if (params.category_slug) {
    filtered = filtered.filter((a) => a.category?.slug === params.category_slug)
  }
  if (params.tag_slug) {
    filtered = filtered.filter((a) => a.tags.some((t) => t.slug === params.tag_slug))
  }
  if (params.keyword) {
    const q = params.keyword.trim().toLowerCase()
    filtered = filtered.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q)
    )
  }

  const page = Math.max(1, params.page || 1)
  const pageSize = Math.max(1, params.page_size || 10)
  const start = (page - 1) * pageSize

  return {
    items: filtered.slice(start, start + pageSize).map(toListItem),
    total: filtered.length,
    page,
    page_size: pageSize,
  }
}

export async function getStaticArticle(slug: string): Promise<ArticleDetail> {
  const state = loadContentState()
  const found = state.articles.find((a) => a.slug === slug && a.status === 'published')
  if (!found) {
    fail('文章不存在')
  }
  return hydrateArticle(state, found)
}

export async function listStaticCategories(): Promise<PublicCategory[]> {
  const state = loadContentState()
  const published = state.articles.filter((a) => a.status === 'published')
  return state.categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    article_count: published.filter((a) => a.category_id === cat.id).length,
  }))
}

export async function listStaticTags(): Promise<PublicTag[]> {
  const state = loadContentState()
  const published = state.articles.filter((a) => a.status === 'published')
  return state.tags.map((tag) => ({
    id: tag.id,
    name: tag.name,
    slug: tag.slug,
    color: tag.color,
    article_count: published.filter((a) => a.tag_ids.includes(tag.id)).length,
  }))
}

export async function listStaticComments(slug: string): Promise<PublicCommentNode[]> {
  const state = loadContentState()
  const article = state.articles.find((a) => a.slug === slug)
  if (!article) return []
  return buildPublicCommentTree(state.comments, article.id)
}

export async function submitStaticComment(
  slug: string,
  data: PublicCommentSubmit
): Promise<{ id: number; status: string }> {
  const state = loadContentState()
  const article = state.articles.find((a) => a.slug === slug)
  if (!article) fail('文章不存在')

  const status: CommentStatus = state.siteInfo.comment_need_audit ? 'pending' : 'approved'
  const newComment: CommentItem = {
    id: state.nextId++,
    article_id: article.id,
    article_title: article.title,
    article_slug: article.slug,
    parent_id: data.parent_id ?? null,
    author_name: data.author_name,
    author_email: '',
    author_url: data.author_url || null,
    content: data.content,
    ip_address: null,
    status,
    is_admin: false,
    created_at: nowIso(),
  }
  state.comments.push(newComment)
  saveContentState(state)
  return { id: newComment.id, status }
}
