import type { ArticleDetail, ArticleListItem } from '@/api/article'
import type { BloggerStatus, SiteSettings } from '@/api/mediaAndSetting'
import type {
  PublicArticlesQuery,
  PublicCategory,
  PublicCommentNode,
  PublicCommentSubmit,
  PublicTag,
} from '@/api/publicBlog'
import type { PageResult } from '@/utils/request'

const baseUrl = import.meta.env.BASE_URL
const STORAGE_KEY = 'personal_blog_static_demo_comments_v1'

const demoStatus: BloggerStatus = {
  state: 'coding',
  label: '正在写代码',
  app_name: 'VS Code',
  note: '今天也在认真记录生活与技术，GitHub Pages 静态演示模式已开启。',
  updated_at: '2026-12-09T10:00:00Z',
}

const demoSiteInfo: SiteSettings = {
  site_title: '我的个人博客',
  site_subtitle: '记录技术思考与生活点滴',
  site_description: '一间向阳的线上书房：写下 Vue 3、FastAPI、SQLite 实践笔记，也收存日常里的微光。',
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
  blogger_status: demoStatus,
  comment_enabled: true,
  comment_need_audit: false,
  posts_per_page: 10,
}

const rawCategories: Omit<PublicCategory, 'article_count'>[] = [
  { id: 1, name: '数字书房', slug: 'digital-study', description: '关于网站设计、排版与个人主页的建造笔记。' },
  { id: 2, name: '工程手记', slug: 'engineering', description: 'Vue 3、FastAPI 与 SQLite 实战经验整理。' },
  { id: 3, name: '日常随笔', slug: 'daily-notes', description: '十二月窗边的阳光、咖啡与读书片段。' },
]

const rawTags: Omit<PublicTag, 'article_count'>[] = [
  { id: 1, name: 'Vue 3', slug: 'vue3', color: '#9c4353' },
  { id: 2, name: 'FastAPI', slug: 'fastapi', color: '#4f7a65' },
  { id: 3, name: 'SQLite', slug: 'sqlite', color: '#5c6b8a' },
  { id: 4, name: '设计笔记', slug: 'design', color: '#b57c4a' },
  { id: 5, name: '生活切片', slug: 'life', color: '#8a6277' },
]

const demoArticles: ArticleDetail[] = [
  {
    id: 1,
    title: '你好，一间会随天光变化的数字书房',
    slug: 'hello-living-digital-room',
    summary: '用书纸色、玫瑰墨红与昼夜水彩画布，给个人博客留出一张安静的书桌：清晨透明、午后晴朗、入夜点起台灯。',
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

> 页面是静态部署在 GitHub Pages 的演示版本；若需体验完整的后台写作、媒体库上传与 SQLite 数据持久化，可以在本地启动 FastAPI + Vue 3 全栈服务。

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
    summary: '个人博客不需要沉重的多节点集群：开启 WAL 日志、配合异步会话与定期 ZIP/DB 备份，就能跑得稳稳当当。',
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

这套博客系统的后端选了 **FastAPI + SQLAlchemy Async + SQLite**，原因很简单：备份只是一份 \`blog.db\` 文件，迁移成本几乎为零。

### 关键配置清单

- 开启 \`PRAGMA journal_mode=WAL;\` 与 \`PRAGMA busy_timeout=5000;\`，并发读写评论与浏览量统计时不易锁表。
- 管理后台内置一键下载 \`.db\` 原始库与 Markdown 文章归档 ZIP。
- 通过 Pydantic v2 严格区分公开接口响应与管理员鉴权响应。

\`\`\`python
@event.listens_for(engine.sync_engine, "connect")
def set_sqlite_pragma(dbapi_connection, _):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()
\`\`\``,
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
]

const initialComments: Record<string, PublicCommentNode[]> = {
  'hello-living-digital-room': [
    {
      id: 101,
      parent_id: null,
      author_name: '路过的旅人',
      author_url: 'https://github.com/whhyy7335',
      content: '昼夜切换水彩画布的质感太舒服了，23:00 的台灯氛围很有书房感！',
      is_admin: false,
      created_at: '2026-12-08T13:15:00Z',
      replies: [
        {
          id: 102,
          parent_id: 101,
          author_name: 'whhyy7335',
          author_url: 'https://github.com/whhyy7335',
          content: '谢谢喜欢！GitHub Pages 里也保留了时间机器和留言演示，欢迎随便点点看。',
          is_admin: true,
          created_at: '2026-12-08T14:02:00Z',
          replies: [],
        },
      ],
    },
  ],
}

function loadCommentMap(): Record<string, PublicCommentNode[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      return JSON.parse(raw) as Record<string, PublicCommentNode[]>
    }
  } catch {
    // ignore storage access issues
  }
  return structuredClone(initialComments)
}

function saveCommentMap(map: Record<string, PublicCommentNode[]>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // ignore storage access issues
  }
}

function countComments(nodes: PublicCommentNode[]): number {
  return nodes.reduce((sum, n) => sum + 1 + countComments(n.replies || []), 0)
}

function insertReply(nodes: PublicCommentNode[], parentId: number, item: PublicCommentNode): boolean {
  for (const node of nodes) {
    if (node.id === parentId) {
      node.replies = [...(node.replies || []), item]
      return true
    }
    if (node.replies?.length && insertReply(node.replies, parentId, item)) {
      return true
    }
  }
  return false
}

export async function getStaticSiteInfo(): Promise<SiteSettings> {
  return structuredClone(demoSiteInfo)
}

export async function getStaticStatus(): Promise<BloggerStatus> {
  return structuredClone(demoStatus)
}

export async function listStaticArticles(
  params: PublicArticlesQuery
): Promise<PageResult<ArticleListItem>> {
  const commentMap = loadCommentMap()
  let filtered = demoArticles.map((art) => ({
    ...art,
    comment_count: countComments(commentMap[art.slug] || []),
  }))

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
  const items: ArticleListItem[] = filtered.slice(start, start + pageSize).map((item) => ({
    id: item.id,
    title: item.title,
    slug: item.slug,
    summary: item.summary,
    cover_image: item.cover_image,
    status: item.status,
    is_pinned: item.is_pinned,
    is_featured: item.is_featured,
    allow_comment: item.allow_comment,
    view_count: item.view_count,
    comment_count: item.comment_count,
    category: item.category,
    tags: item.tags,
    published_at: item.published_at,
    deleted_at: item.deleted_at,
    created_at: item.created_at,
    updated_at: item.updated_at,
  }))

  return {
    items,
    total: filtered.length,
    page,
    page_size: pageSize,
  }
}

export async function getStaticArticle(slug: string): Promise<ArticleDetail> {
  const found = demoArticles.find((a) => a.slug === slug)
  if (!found) {
    throw new Error('文章不存在')
  }
  found.view_count += 1
  const commentMap = loadCommentMap()
  return {
    ...structuredClone(found),
    comment_count: countComments(commentMap[slug] || []),
  }
}

export async function listStaticCategories(): Promise<PublicCategory[]> {
  return rawCategories.map((cat) => ({
    ...cat,
    article_count: demoArticles.filter((a) => a.category?.slug === cat.slug).length,
  }))
}

export async function listStaticTags(): Promise<PublicTag[]> {
  return rawTags.map((tag) => ({
    ...tag,
    article_count: demoArticles.filter((a) => a.tags.some((t) => t.slug === tag.slug)).length,
  }))
}

export async function listStaticComments(slug: string): Promise<PublicCommentNode[]> {
  const commentMap = loadCommentMap()
  return structuredClone(commentMap[slug] || [])
}

export async function submitStaticComment(
  slug: string,
  data: PublicCommentSubmit
): Promise<{ id: number; status: string }> {
  const commentMap = loadCommentMap()
  const list = commentMap[slug] || []
  const newNode: PublicCommentNode = {
    id: Date.now(),
    parent_id: data.parent_id ?? null,
    author_name: data.author_name,
    author_url: data.author_url || '',
    content: data.content,
    is_admin: false,
    created_at: new Date().toISOString(),
    replies: [],
  }

  if (data.parent_id && insertReply(list, data.parent_id, newNode)) {
    commentMap[slug] = list
  } else {
    commentMap[slug] = [...list, newNode]
  }
  saveCommentMap(commentMap)

  return {
    id: newNode.id,
    status: 'approved',
  }
}
