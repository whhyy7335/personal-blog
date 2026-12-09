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
import type { PageResult } from '@/utils/request'

const baseUrl = import.meta.env.BASE_URL
const STATE_KEY = 'personal_blog_static_demo_state_v2'

interface StaticDemoState {
  adminPassword: string
  user: UserInfo
  siteInfo: SiteSettings
  categories: Omit<CategoryItem, 'article_count'>[]
  tags: Omit<TagItem, 'article_count'>[]
  articles: ArticleDetail[]
  comments: CommentItem[]
  media: MediaItem[]
  nextId: number
}

function nowIso(): string {
  return new Date().toISOString()
}

function createInitialState(): StaticDemoState {
  const status: BloggerStatus = {
    state: 'coding',
    label: '正在写代码',
    app_name: 'VS Code',
    note: '今天也在认真记录生活与技术，GitHub Pages 静态演示模式已开启。',
    updated_at: '2026-12-09T10:00:00Z',
  }

  return {
    adminPassword: '000000',
    user: {
      id: 1,
      username: 'whhyy7335',
      email: 'admin@example.com',
      nickname: 'whhyy7335',
      avatar: null,
      bio: '折腾全栈小工具与排版美学的写作者。',
      role: 'admin',
      is_active: 1,
      last_login_at: '2026-12-09T10:00:00Z',
      created_at: '2026-12-01T08:00:00Z',
    },
    siteInfo: {
      site_title: '我的个人博客',
      site_subtitle: '记录技术思考与生活点滴',
      site_description:
        '一间向阳的线上书房：写下 Vue 3、FastAPI、SQLite 实践笔记，也收存日常里的微光。',
      site_logo: '',
      site_favicon: '',
      footer_copyright: '© 2026 Personal Blog · Static Demo on GitHub Pages',
      icp_number: '',
      blogger_nickname: 'whhyy7335',
      blogger_avatar: '',
      blogger_bio: '折腾全栈小工具与排版美学的写作者，把代码工程和日常随笔放在同一张书桌上。',
      social_links: {
        github: 'https://github.com/whhyy7335',
        email: '',
        twitter: 'https://x.com/whhyy709',
        reddit: 'https://www.reddit.com/user/Novel_Review2687/',
        website: 'https://whhyy7335.github.io/personal-blog/',
      },
      blogger_status: status,
      comment_enabled: true,
      comment_need_audit: false,
      posts_per_page: 10,
    },
    categories: [
      {
        id: 1,
        name: '数字书房',
        slug: 'digital-study',
        description: '关于网站设计、排版与个人主页的建造笔记。',
        sort_order: 1,
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
      },
      {
        id: 2,
        name: '工程手记',
        slug: 'engineering',
        description: 'Vue 3、FastAPI 与 SQLite 实战经验整理。',
        sort_order: 2,
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
      },
      {
        id: 3,
        name: '日常随笔',
        slug: 'daily-notes',
        description: '十二月窗边的阳光、咖啡与读书片段。',
        sort_order: 3,
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
      },
    ],
    tags: [
      { id: 1, name: 'Vue 3', slug: 'vue3', color: '#9c4353', created_at: '2026-12-01T08:00:00Z' },
      { id: 2, name: 'FastAPI', slug: 'fastapi', color: '#4f7a65', created_at: '2026-12-01T08:00:00Z' },
      { id: 3, name: 'SQLite', slug: 'sqlite', color: '#5c6b8a', created_at: '2026-12-01T08:00:00Z' },
      { id: 4, name: '设计笔记', slug: 'design', color: '#b57c4a', created_at: '2026-12-01T08:00:00Z' },
      { id: 5, name: '生活切片', slug: 'life', color: '#8a6277', created_at: '2026-12-01T08:00:00Z' },
    ],
    articles: [
      {
        id: 1,
        title: '你好，一间会随天光变化的数字书房',
        slug: 'hello-living-digital-room',
        summary:
          '用书纸色、玫瑰墨红与昼夜水彩画布，给个人博客留出一张安静的书桌：清晨透明、午后晴朗、入夜点起台灯。',
        cover_image: `${baseUrl}art/cover-journal.jpg`,
        status: 'published',
        is_pinned: true,
        is_featured: true,
        allow_comment: true,
        view_count: 328,
        comment_count: 2,
        category_id: 1,
        category: { id: 1, name: '数字书房', slug: 'digital-study' },
        tag_ids: [1, 4],
        tags: [
          { id: 1, name: 'Vue 3', slug: 'vue3', color: '#9c4353' },
          { id: 4, name: '设计笔记', slug: 'design', color: '#b57c4a' },
        ],
        published_at: '2026-12-08T09:30:00Z',
        deleted_at: null,
        created_at: '2026-12-08T09:30:00Z',
        updated_at: '2026-12-09T02:00:00Z',
        author_id: 1,
        content: `## 为什么要给博客做昼夜光影？

大多数技术博客像一张白底黑字的说明书，读完就关掉。我想做一间更像真实书房的角落：**早晨打开有薄雾与天光，夜里推门看到桌面暖灯**。

### 设计上的三个小约定

1. **书纸底色与玫瑰墨红**：告别刺眼的纯白与高饱和霓虹，让长文阅读更舒缓。
2. **时间机器（Time Machine）**：即使在午后访问，也可以点一下页面右下角或顶栏的时间切片，预览 \`07:30\`、\`14:00\`、\`18:30\` 与 \`23:00\` 的书桌光线。
3. **Sleepy 在线状态卡**：同步显示博主此刻是在写代码、听歌，还是已经去休息。

> 页面是静态部署在 GitHub Pages 的演示版本；管理后台与评论修改会保存在当前浏览器的 \`localStorage\` 中。

\`\`\`ts
// 根据当前小时计算昼夜水彩图层透明度
const nightOpacity = hour >= 19 || hour < 6 ? 0.92 : 0.08
\`\`\`

欢迎在下方留言板贴一张短笺。`,
      },
      {
        id: 2,
        title: 'FastAPI + SQLite WAL 模式在 Windows 下的轻量实践',
        slug: 'sqlite-wal-windows-notes',
        summary:
          '个人博客不需要沉重的多节点集群：开启 WAL 日志、配合异步会话与定期 ZIP/DB 备份，就能跑得稳稳当当。',
        cover_image: '',
        status: 'published',
        is_pinned: false,
        is_featured: false,
        allow_comment: true,
        view_count: 214,
        comment_count: 0,
        category_id: 2,
        category: { id: 2, name: '工程手记', slug: 'engineering' },
        tag_ids: [2, 3],
        tags: [
          { id: 2, name: 'FastAPI', slug: 'fastapi', color: '#4f7a65' },
          { id: 3, name: 'SQLite', slug: 'sqlite', color: '#5c6b8a' },
        ],
        published_at: '2026-12-05T14:20:00Z',
        deleted_at: null,
        created_at: '2026-12-05T14:20:00Z',
        updated_at: '2026-12-06T11:10:00Z',
        author_id: 1,
        content: `## 单文件数据库刚刚好

这套博客系统的后端选了 **FastAPI + SQLAlchemy + SQLite**，原因很简单：备份只是一份 \`blog.db\` 文件，迁移成本几乎为零。

### 关键配置清单

- 开启 \`PRAGMA journal_mode=WAL;\` 与 \`PRAGMA busy_timeout=5000;\`，并发读写评论与浏览量统计时不易锁表。
- 管理后台内置一键下载 \`.db\` 原始库与 Markdown 文章归档 ZIP。
- 通过 Pydantic v2 严格区分公开接口响应与管理员鉴权响应。`,
      },
      {
        id: 3,
        title: '十二月晴朗书桌：把零散灵感收进归档页',
        slug: 'december-sunny-desk',
        summary: '整理年度书签、挑出值得保留的小项目，把写了一半的草稿慢慢补全成能拿得出手的作品。',
        cover_image: '',
        status: 'published',
        is_pinned: false,
        is_featured: false,
        allow_comment: true,
        view_count: 169,
        comment_count: 0,
        category_id: 3,
        category: { id: 3, name: '日常随笔', slug: 'daily-notes' },
        tag_ids: [4, 5],
        tags: [
          { id: 4, name: '设计笔记', slug: 'design', color: '#b57c4a' },
          { id: 5, name: '生活切片', slug: 'life', color: '#8a6277' },
        ],
        published_at: '2026-12-01T16:45:00Z',
        deleted_at: null,
        created_at: '2026-12-01T16:45:00Z',
        updated_at: '2026-12-02T08:15:00Z',
        author_id: 1,
        content: `## 冬日午后的日光角度

十二月的太阳落得早，下午两点多斜斜穿过窗框，把笔记本边缘晒出一条暖橘色的光带。

### 本月想完成的小事

- 把博客前端的动效和滚动画布调顺手。
- 在 GitHub、X 和 Reddit 上持续分享做出来的有趣小工具。
- 读完案头搁了半年的两本技术与排版小书。

如果你也是从 GitHub 主页逛过来的朋友，祝你今天码字顺利。`,
      },
    ],
    comments: [
      {
        id: 101,
        article_id: 1,
        article_title: '你好，一间会随天光变化的数字书房',
        article_slug: 'hello-living-digital-room',
        parent_id: null,
        author_name: '路过的旅人',
        author_email: 'traveler@example.com',
        author_url: 'https://github.com/whhyy7335',
        content: '昼夜切换水彩画布的质感太舒服了，23:00 的台灯氛围很有书房感！',
        ip_address: '127.0.0.1',
        status: 'approved',
        is_admin: false,
        created_at: '2026-12-08T13:15:00Z',
      },
      {
        id: 102,
        article_id: 1,
        article_title: '你好，一间会随天光变化的数字书房',
        article_slug: 'hello-living-digital-room',
        parent_id: 101,
        author_name: 'whhyy7335',
        author_email: 'admin@example.com',
        author_url: 'https://github.com/whhyy7335',
        content: '谢谢喜欢！GitHub Pages 里也保留了时间机器与后台管理体验，欢迎随便点点看。',
        ip_address: '127.0.0.1',
        status: 'approved',
        is_admin: true,
        created_at: '2026-12-08T14:02:00Z',
      },
    ],
    media: [
      {
        id: 1,
        uploader_id: 1,
        original_name: 'cover-journal.jpg',
        filename: 'cover-journal.jpg',
        file_path: 'art/cover-journal.jpg',
        url: `${baseUrl}art/cover-journal.jpg`,
        mime_type: 'image/jpeg',
        size: 184320,
        created_at: '2026-12-08T09:00:00Z',
      },
      {
        id: 2,
        uploader_id: 1,
        original_name: 'hero-day.jpg',
        filename: 'hero-day.jpg',
        file_path: 'art/hero-day.jpg',
        url: `${baseUrl}art/hero-day.jpg`,
        mime_type: 'image/jpeg',
        size: 652234,
        created_at: '2026-12-08T09:00:00Z',
      },
      {
        id: 3,
        uploader_id: 1,
        original_name: 'hero-night.jpg',
        filename: 'hero-night.jpg',
        file_path: 'art/hero-night.jpg',
        url: `${baseUrl}art/hero-night.jpg`,
        mime_type: 'image/jpeg',
        size: 618420,
        created_at: '2026-12-08T09:00:00Z',
      },
    ],
    nextId: 1000,
  }
}

function loadState(): StaticDemoState {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (raw) {
      return JSON.parse(raw) as StaticDemoState
    }
  } catch {
    // ignore storage read error
  }
  const initial = createInitialState()
  saveState(initial)
  return initial
}

function saveState(state: StaticDemoState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state))
  } catch {
    // ignore storage quota error
  }
}

function fail(message: string): never {
  ElMessage.error(message)
  throw new Error(message)
}

function hydrateArticle(state: StaticDemoState, art: ArticleDetail): ArticleDetail {
  const cat = state.categories.find((c) => c.id === art.category_id) || null
  const tags = state.tags
    .filter((t) => art.tag_ids.includes(t.id))
    .map((t) => ({ id: t.id, name: t.name, slug: t.slug, color: t.color }))
  const commentCount = state.comments.filter(
    (c) => c.article_id === art.id && c.status === 'approved'
  ).length

  return {
    ...structuredClone(art),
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
  const state = loadState()
  const username = payload.username.trim()
  const validUser = username === state.user.username || username === state.user.email
  if (!validUser || payload.password !== state.adminPassword) {
    fail('用户名或密码错误')
  }
  state.user.last_login_at = nowIso()
  saveState(state)
  return {
    access_token: 'static-demo-jwt-token',
    token_type: 'bearer',
    expires_in: 86400,
    user: structuredClone(state.user),
  }
}

export async function staticGetMe(): Promise<UserInfo> {
  const token = localStorage.getItem('blog_admin_token')
  if (!token) {
    fail('登录已过期，请重新登录')
  }
  const state = loadState()
  return structuredClone(state.user)
}

export async function staticChangePassword(data: {
  old_password: string
  new_password: string
}): Promise<null> {
  const state = loadState()
  if (data.old_password !== state.adminPassword) {
    fail('原密码不正确')
  }
  state.adminPassword = data.new_password
  saveState(state)
  return null
}

export async function staticHealthCheck(): Promise<{ status: string; database: string }> {
  return { status: 'ok', database: 'static-demo' }
}

/* ---------- Dashboard ---------- */

export async function staticGetDashboardStats(days: 7 | 30 = 7): Promise<DashboardStats> {
  const state = loadState()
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
  const state = loadState()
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
  const state = loadState()
  const found = state.articles.find((a) => a.id === id)
  if (!found) fail('文章不存在')
  return hydrateArticle(state, found)
}

export async function staticCreateArticle(data: ArticlePayload): Promise<ArticleDetail> {
  const state = loadState()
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
    author_id: state.user.id,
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
  saveState(state)
  return hydrateArticle(state, created)
}

export async function staticUpdateArticle(id: number, data: ArticlePayload): Promise<ArticleDetail> {
  const state = loadState()
  const target = state.articles.find((a) => a.id === id)
  if (!target) fail('文章不存在')

  const slug = data.slug.trim() || target.slug
  if (state.articles.some((a) => a.id !== id && a.slug === slug)) {
    fail('文章别名 (slug) 已被占用')
  }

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
  saveState(state)
  return hydrateArticle(state, target)
}

export async function staticPatchArticleStatus(
  id: number,
  status: ArticleStatus
): Promise<{ id: number; status: ArticleStatus }> {
  const state = loadState()
  const target = state.articles.find((a) => a.id === id)
  if (!target) fail('文章不存在')

  const now = nowIso()
  target.status = status
  target.deleted_at = status === 'trashed' ? now : null
  if (status === 'published' && !target.published_at) {
    target.published_at = now
  }
  target.updated_at = now
  saveState(state)
  return { id, status }
}

export async function staticBatchArticles(
  ids: number[],
  action: BatchArticleAction
): Promise<{ affected: number }> {
  const state = loadState()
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
  saveState(state)
  return { affected }
}

export async function staticDeleteArticle(id: number): Promise<null> {
  const state = loadState()
  state.articles = state.articles.filter((a) => a.id !== id)
  state.comments = state.comments.filter((c) => c.article_id !== id)
  saveState(state)
  return null
}

/* ---------- Categories & Tags ---------- */

export async function staticListAdminCategories(): Promise<CategoryItem[]> {
  const state = loadState()
  return [...state.categories]
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
    .map((cat) => ({
      ...structuredClone(cat),
      article_count: state.articles.filter(
        (a) => a.category_id === cat.id && a.status !== 'trashed'
      ).length,
    }))
}

export async function staticCreateCategory(data: CategoryForm): Promise<CategoryItem> {
  const state = loadState()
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
  saveState(state)
  return { ...structuredClone(item), article_count: 0 }
}

export async function staticUpdateCategory(id: number, data: CategoryForm): Promise<CategoryItem> {
  const state = loadState()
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
  saveState(state)
  return {
    ...structuredClone(item),
    article_count: state.articles.filter((a) => a.category_id === id && a.status !== 'trashed')
      .length,
  }
}

export async function staticDeleteCategory(id: number, reassignToDefault = false): Promise<null> {
  const state = loadState()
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
  saveState(state)
  return null
}

export async function staticListAdminTags(keyword?: string): Promise<TagItem[]> {
  const state = loadState()
  const q = (keyword || '').trim().toLowerCase()
  return state.tags
    .filter((t) => !q || t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q))
    .map((tag) => ({
      ...structuredClone(tag),
      article_count: state.articles.filter(
        (a) => a.tag_ids.includes(tag.id) && a.status !== 'trashed'
      ).length,
    }))
}

export async function staticCreateTag(data: TagForm): Promise<TagItem> {
  const state = loadState()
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
  saveState(state)
  return { ...structuredClone(tag), article_count: 0 }
}

export async function staticUpdateTag(id: number, data: TagForm): Promise<TagItem> {
  const state = loadState()
  const tag = state.tags.find((t) => t.id === id)
  if (!tag) fail('标签不存在')
  if (state.tags.some((t) => t.id !== id && t.slug === data.slug.trim())) {
    fail('标签别名已被占用')
  }
  tag.name = data.name.trim()
  tag.slug = data.slug.trim()
  tag.color = data.color || tag.color
  saveState(state)
  return {
    ...structuredClone(tag),
    article_count: state.articles.filter((a) => a.tag_ids.includes(id) && a.status !== 'trashed')
      .length,
  }
}

export async function staticDeleteTag(id: number): Promise<null> {
  const state = loadState()
  for (const art of state.articles) {
    art.tag_ids = art.tag_ids.filter((tid) => tid !== id)
  }
  state.tags = state.tags.filter((t) => t.id !== id)
  saveState(state)
  return null
}

/* ---------- Admin Comments ---------- */

export async function staticListAdminComments(
  params: CommentQuery
): Promise<PageResult<CommentItem>> {
  const state = loadState()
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
    items: structuredClone(list.slice(start, start + pageSize)),
    total: list.length,
    page,
    page_size: pageSize,
  }
}

export async function staticPatchCommentStatus(
  id: number,
  status: CommentStatus
): Promise<{ id: number; status: CommentStatus }> {
  const state = loadState()
  const cmt = state.comments.find((c) => c.id === id)
  if (!cmt) fail('评论不存在')
  cmt.status = status
  saveState(state)
  return { id, status }
}

export async function staticBatchCommentStatus(
  ids: number[],
  status: CommentStatus
): Promise<{ affected: number }> {
  const state = loadState()
  let affected = 0
  for (const cmt of state.comments) {
    if (ids.includes(cmt.id)) {
      cmt.status = status
      affected += 1
    }
  }
  saveState(state)
  return { affected }
}

export async function staticReplyComment(id: number, content: string): Promise<CommentItem> {
  const state = loadState()
  const parent = state.comments.find((c) => c.id === id)
  if (!parent) fail('原评论不存在')
  const reply: CommentItem = {
    id: state.nextId++,
    article_id: parent.article_id,
    article_title: parent.article_title,
    article_slug: parent.article_slug,
    parent_id: parent.id,
    author_name: state.user.nickname || state.user.username,
    author_email: state.user.email,
    author_url: state.siteInfo.social_links.github || null,
    content: content.trim(),
    ip_address: '127.0.0.1',
    status: 'approved',
    is_admin: true,
    created_at: nowIso(),
  }
  state.comments.push(reply)
  saveState(state)
  return structuredClone(reply)
}

export async function staticDeleteComment(id: number): Promise<null> {
  const state = loadState()
  state.comments = state.comments.filter((c) => c.id !== id && c.parent_id !== id)
  saveState(state)
  return null
}

/* ---------- Media, Settings & Backups ---------- */

export async function staticListMedia(page = 1, page_size = 20): Promise<PageResult<MediaItem>> {
  const state = loadState()
  const start = (Math.max(1, page) - 1) * Math.max(1, page_size)
  return {
    items: structuredClone(state.media.slice(start, start + page_size)),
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
  const state = loadState()
  const item: MediaItem = {
    id: state.nextId++,
    uploader_id: state.user.id,
    original_name: file.name,
    filename: file.name,
    file_path: `uploads/${file.name}`,
    url: dataUrl,
    mime_type: file.type || 'application/octet-stream',
    size: file.size,
    created_at: nowIso(),
  }
  state.media.unshift(item)
  saveState(state)
  return structuredClone(item)
}

export async function staticDeleteMedia(id: number, force = false): Promise<null> {
  const state = loadState()
  const item = state.media.find((m) => m.id === id)
  if (!item) fail('媒体文件不存在')
  const referenced = state.articles.some(
    (a) => a.cover_image === item.url || a.content.includes(item.url)
  )
  if (referenced && !force) {
    fail('该媒体文件正被文章引用，请确认强制删除')
  }
  state.media = state.media.filter((m) => m.id !== id)
  saveState(state)
  return null
}

export async function staticGetSettings(): Promise<SiteSettings> {
  const state = loadState()
  return structuredClone(state.siteInfo)
}

export async function staticUpdateSettings(data: SiteSettings): Promise<SiteSettings> {
  const state = loadState()
  state.siteInfo = structuredClone(data)
  saveState(state)
  return structuredClone(state.siteInfo)
}

export async function staticUpdateBloggerStatus(data: BloggerStatus): Promise<BloggerStatus> {
  const state = loadState()
  state.siteInfo.blogger_status = {
    ...structuredClone(data),
    updated_at: nowIso(),
  }
  saveState(state)
  return structuredClone(state.siteInfo.blogger_status)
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
  const state = loadState()
  triggerClientDownload(
    'blog_static_demo_backup.json',
    JSON.stringify(state, null, 2),
    'application/json;charset=utf-8'
  )
  ElMessage.success('已导出当前静态演示库 JSON 快照')
}

export async function staticDownloadMarkdownBackup(): Promise<void> {
  const state = loadState()
  const mdBundle = state.articles
    .filter((a) => a.status !== 'trashed')
    .map(
      (a) =>
        `---\ntitle: ${a.title}\nslug: ${a.slug}\nstatus: ${a.status}\npublished_at: ${a.published_at || ''}\n---\n\n${a.content}\n`
    )
    .join('\n\n<!-- ===================================== -->\n\n')
  triggerClientDownload('blog_articles_export.md', mdBundle, 'text/markdown;charset=utf-8')
  ElMessage.success('已导出静态演示文章 Markdown 合集')
}

/* ---------- Public Blog ---------- */

export async function getStaticSiteInfo(): Promise<SiteSettings> {
  const state = loadState()
  return structuredClone(state.siteInfo)
}

export async function getStaticStatus(): Promise<BloggerStatus> {
  const state = loadState()
  return structuredClone(state.siteInfo.blogger_status)
}

export async function listStaticArticles(
  params: PublicArticlesQuery
): Promise<PageResult<ArticleListItem>> {
  const state = loadState()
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
  const state = loadState()
  const found = state.articles.find((a) => a.slug === slug && a.status === 'published')
  if (!found) {
    fail('文章不存在')
  }
  found.view_count += 1
  saveState(state)
  return hydrateArticle(state, found)
}

export async function listStaticCategories(): Promise<PublicCategory[]> {
  const state = loadState()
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
  const state = loadState()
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
  const state = loadState()
  const article = state.articles.find((a) => a.slug === slug)
  if (!article) return []
  return buildPublicCommentTree(state.comments, article.id)
}

export async function submitStaticComment(
  slug: string,
  data: PublicCommentSubmit
): Promise<{ id: number; status: string }> {
  const state = loadState()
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
    author_email: data.author_email,
    author_url: data.author_url || null,
    content: data.content,
    ip_address: '127.0.0.1',
    status,
    is_admin: false,
    created_at: nowIso(),
  }
  state.comments.push(newComment)
  saveState(state)
  return { id: newComment.id, status }
}
