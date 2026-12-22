<template>
  <div class="post-page">
    <div class="read-progress-track">
      <div class="read-progress-bar" :style="{ width: `${readProgress}%` }" />
    </div>

    <div v-loading="loading" class="post-layout">
      <article v-if="article" class="post-article">
        <header v-reveal class="article-header">
          <div class="article-crumb">
            <router-link to="/">首页</router-link>
            <span>/</span>
            <router-link
              v-if="article.category"
              :to="{ path: '/archive', query: { category: article.category.slug } }"
            >
              {{ article.category.name }}
            </router-link>
            <span v-else>未分类</span>
          </div>

          <h1 class="article-title">{{ article.title }}</h1>

          <div class="article-meta">
            <span>{{ formatDateTime(article.published_at || article.created_at, 'YYYY年MM月DD日 HH:mm') }}</span>
            <span>·</span>
            <span>约 {{ estimatedMinutes }} 分钟阅读</span>
            <span>·</span>
            <span>{{ article.view_count }} 阅</span>
            <span>·</span>
            <span>{{ article.comment_count }} 笺</span>
          </div>

          <div v-if="article.tags.length > 0" class="article-tags">
            <router-link
              v-for="tag in article.tags"
              :key="tag.id"
              :to="{ path: '/archive', query: { tag: tag.slug } }"
              class="tag-pill"
            >
              # {{ tag.name }}
            </router-link>
          </div>

          <img v-if="article.cover_image" :src="article.cover_image" :alt="article.title" class="article-cover" />
        </header>

        <div v-reveal="80" class="article-content-card">
          <MdPreview
            :id="previewId"
            :model-value="renderedContent"
            :theme="isNight ? 'dark' : 'light'"
            :sanitize="sanitizeHtml"
          />
        </div>

        <section v-reveal="120" class="comments-section">
          <div class="chap-header">
            <span class="chap-no">Letters</span>
            <span class="chap-en">留一封短笺 · {{ totalComments }}</span>
            <i class="chap-rule" aria-hidden="true" />
          </div>

          <div v-if="!article.allow_comment || !siteInfo.comment_enabled" class="comment-closed">
            当前文章暂未开放短笺投递。
          </div>

          <form v-else class="comment-form" @submit.prevent="submitComment">
            <div v-if="replyTarget" class="reply-banner">
              <span>正在回复 <strong>@{{ replyTarget.author_name }}</strong>：{{ replyTarget.content }}</span>
              <button type="button" class="cancel-reply-btn" @click="replyTarget = null">取消回复</button>
            </div>

            <div v-if="isCloudCommentEnabled" class="visitor-auth-bar">
              <template v-if="visitorAuth.isLoggedIn">
                <div class="logged-in-info">
                  <span class="visitor-badge">@{{ visitorAuth.user?.username }}</span>
                  <span class="visitor-privacy">已登录 · 邮箱仅博主后台可见</span>
                </div>
                <button type="button" class="cancel-reply-btn" @click="visitorAuth.logout()">
                  退出登录
                </button>
              </template>
              <template v-else>
                <div class="guest-info">
                  <span>留言前请先注册或登录（邮箱仅博主后台可见，不公开显示）</span>
                </div>
                <div class="guest-actions">
                  <button type="button" class="mini-auth-btn primary" @click="visitorAuth.openRegister()">
                    注册账号
                  </button>
                  <button type="button" class="mini-auth-btn" @click="visitorAuth.openLogin()">
                    登录
                  </button>
                </div>
              </template>
            </div>

            <div v-else class="form-row-3">
              <el-input v-model="commentForm.author_name" placeholder="你的称呼 *" maxlength="50" />
              <el-input v-model="commentForm.author_email" placeholder="邮箱（不会公开）*" maxlength="120" />
              <el-input v-model="commentForm.author_url" placeholder="个人网站（选填）" maxlength="255" />
            </div>

            <el-input
              v-model="commentForm.content"
              type="textarea"
              :rows="4"
              maxlength="2000"
              show-word-limit
              :placeholder="
                isCloudCommentEnabled && !visitorAuth.isLoggedIn
                  ? '点击此处注册/登录后即可写下留言...'
                  : '写下你的想法、问候或建议...'
              "
              @focus="onComposerFocus"
            />

            <div class="form-submit-row">
              <span class="audit-hint">
                {{
                  isCloudCommentEnabled
                    ? '登录后寄出即可实时展示，邮箱仅博主可见'
                    : siteInfo.comment_need_audit
                      ? '寄出后经博主翻阅即可展示'
                      : '寄出后将立即贴在信板上'
                }}
              </span>
              <button type="submit" class="paint-btn paint-btn-sm" :disabled="submitting">
                {{
                  submitting
                    ? '寄出中...'
                    : isCloudCommentEnabled && !visitorAuth.isLoggedIn
                      ? '注册 / 登录后留言'
                      : '寄出短笺'
                }}
              </button>
            </div>
          </form>

          <div v-if="comments.length > 0" class="comment-tree">
            <CommentNode
              v-for="node in comments"
              :key="node.id"
              :node="node"
              @reply="onSelectReply"
            />
          </div>
          <el-empty v-else description="信箱还空着，来做第一个写信的人吧" :image-size="60" />
        </section>
      </article>

      <aside v-if="article" class="toc-aside">
        <div class="toc-card">
          <div class="toc-title">书页目录</div>
          <MdCatalog
            :editor-id="previewId"
            :scroll-element="scrollEl"
            :theme="isNight ? 'dark' : 'light'"
          />
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { MdCatalog, MdPreview } from 'md-editor-v3'
import 'md-editor-v3/lib/preview.css'

import type { ArticleDetail } from '@/api/article'
import { isCloudCommentEnabled } from '@/api/commentCloud'
import {
  getPublicArticleApi,
  listPublicCommentsApi,
  submitPublicCommentApi,
  type PublicCommentNode,
} from '@/api/publicBlog'
import CommentNode from '@/components/blog/CommentNode.vue'
import { useDayCycle } from '@/composables/useDayCycle'
import { usePublicSite } from '@/composables/usePublicSite'
import { useVisitorAuthStore } from '@/stores/visitorAuth'
import { formatDateTime, sanitizeHtml } from '@/utils/format'

const route = useRoute()
const { isNight } = useDayCycle()
const { siteInfo, loadSiteInfo } = usePublicSite()
const visitorAuth = useVisitorAuthStore()

const previewId = 'blog-post-preview'
const scrollEl = document.documentElement

const loading = ref(false)
const submitting = ref(false)
const article = ref<ArticleDetail | null>(null)
const comments = ref<PublicCommentNode[]>([])
const readProgress = ref(0)
const replyTarget = ref<PublicCommentNode | null>(null)

const commentForm = reactive({
  author_name: localStorage.getItem('blog_visitor_name') || '',
  author_email: localStorage.getItem('blog_visitor_email') || '',
  author_url: localStorage.getItem('blog_visitor_url') || '',
  content: '',
})

const estimatedMinutes = computed(() => {
  const len = (article.value?.content || '').length
  return Math.max(1, Math.ceil(len / 450))
})

const baseUrl = import.meta.env.BASE_URL

const renderedContent = computed(() => {
  const raw = article.value?.content || ''
  if (!raw) return ''
  return raw.replace(
    /(!\[[^\]]*\]\()(?:\.?\/?(?:personal-blog\/)?)((?:art|uploads)\/[^)\s]+)(\))/g,
    `$1${baseUrl}$2$3`
  )
})

function countTree(nodes: PublicCommentNode[]): number {
  return nodes.reduce((acc, item) => acc + 1 + countTree(item.replies || []), 0)
}

const totalComments = computed(() => countTree(comments.value))

async function fetchArticleAndComments(slug: string) {
  loading.value = true
  replyTarget.value = null
  try {
    const [art, cmts] = await Promise.all([
      getPublicArticleApi(slug),
      listPublicCommentsApi(slug),
    ])
    article.value = art
    comments.value = cmts
    document.title = `${art.title} - ${siteInfo.value.site_title}`
  } finally {
    loading.value = false
  }
}

function updateScrollProgress() {
  const doc = document.documentElement
  const totalScroll = doc.scrollHeight - doc.clientHeight
  if (totalScroll <= 0) {
    readProgress.value = 0
    return
  }
  readProgress.value = Math.min(100, Math.max(0, Math.round((window.scrollY / totalScroll) * 100)))
}

function onComposerFocus() {
  if (isCloudCommentEnabled && !visitorAuth.isLoggedIn) {
    visitorAuth.openRegister()
  }
}

function onSelectReply(node: PublicCommentNode) {
  if (isCloudCommentEnabled && !visitorAuth.isLoggedIn) {
    visitorAuth.openRegister()
    return
  }
  replyTarget.value = node
  const el = document.querySelector('.comment-form')
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

async function submitComment() {
  if (!article.value) return
  if (isCloudCommentEnabled) {
    if (!visitorAuth.isLoggedIn) {
      visitorAuth.openRegister()
      return
    }
    if (!commentForm.content.trim()) {
      ElMessage.warning('请先写下留言内容')
      return
    }
    submitting.value = true
    try {
      const res = await submitPublicCommentApi(article.value.slug, {
        parent_id: replyTarget.value?.id ?? null,
        author_name: visitorAuth.user?.username || '',
        author_email: visitorAuth.user?.email || '',
        author_url: visitorAuth.user?.website || undefined,
        content: commentForm.content.trim(),
        article_title: article.value.title,
      })
      commentForm.content = ''
      replyTarget.value = null
      if (res.status === 'approved') {
        ElMessage.success('短笺已贴上信板')
        comments.value = await listPublicCommentsApi(article.value.slug)
      } else {
        ElMessage.success('短笺已收到，博主翻阅后即可展示')
      }
    } catch (err) {
      const status = (err as { status?: number })?.status
      if (status === 401) {
        visitorAuth.logout()
        visitorAuth.openLogin()
      }
    } finally {
      submitting.value = false
    }
    return
  }

  if (!commentForm.author_name.trim() || !commentForm.author_email.trim() || !commentForm.content.trim()) {
    ElMessage.warning('请填写称呼、邮箱和留言内容')
    return
  }
  submitting.value = true
  try {
    localStorage.setItem('blog_visitor_name', commentForm.author_name.trim())
    localStorage.setItem('blog_visitor_email', commentForm.author_email.trim())
    localStorage.setItem('blog_visitor_url', commentForm.author_url.trim())

    const res = await submitPublicCommentApi(article.value.slug, {
      parent_id: replyTarget.value?.id ?? null,
      author_name: commentForm.author_name.trim(),
      author_email: commentForm.author_email.trim(),
      author_url: commentForm.author_url.trim() || undefined,
      content: commentForm.content.trim(),
      article_title: article.value.title,
    })

    commentForm.content = ''
    replyTarget.value = null
    if (res.status === 'approved') {
      ElMessage.success('短笺已贴上信板')
      comments.value = await listPublicCommentsApi(article.value.slug)
    } else {
      ElMessage.success('短笺已收到，博主翻阅后即可展示')
    }
  } finally {
    submitting.value = false
  }
}

watch(
  () => route.params.slug,
  (slug) => {
    if (typeof slug === 'string' && slug) {
      fetchArticleAndComments(slug)
    }
  }
)

onMounted(async () => {
  await loadSiteInfo()
  if (typeof route.params.slug === 'string') {
    fetchArticleAndComments(route.params.slug)
  }
  window.addEventListener('scroll', updateScrollProgress, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', updateScrollProgress)
})
</script>

<style scoped>
.read-progress-track {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  z-index: 80;
  background: transparent;
}

.read-progress-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--rose), var(--rose-deep));
  transition: width 0.1s linear;
}

.post-layout {
  max-width: 1120px;
  margin: 30px auto 64px;
  padding: 0 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 250px;
  gap: 30px;
  align-items: start;
}

.article-header {
  margin-bottom: 22px;
}

.article-crumb {
  display: flex;
  gap: 8px;
  font-family: var(--serif);
  font-size: 13px;
  color: var(--ink-soft);
  margin-bottom: 12px;
}

.article-crumb a {
  color: var(--rose-deep);
  text-decoration: none;
}

.article-title {
  margin: 0 0 12px;
  font-family: var(--serif);
  font-size: clamp(26px, 3vw, 34px);
  line-height: 1.32;
  color: var(--ink);
}

.article-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-family: var(--latin);
  font-size: 14px;
  color: var(--pencil);
  margin-bottom: 14px;
}

.article-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 18px;
}

.tag-pill {
  text-decoration: none;
  font-family: var(--hand);
  font-size: 12.5px;
  padding: 2px 11px;
  border-radius: 999px;
  color: var(--rose-deep);
  background: var(--rose-soft);
}

.article-cover {
  width: 100%;
  max-height: 360px;
  object-fit: cover;
  border-radius: 14px;
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
  display: block;
}

.article-content-card {
  padding: 28px 32px;
  border-radius: 14px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
}

.article-content-card :deep(.md-editor) {
  background: transparent;
}

.article-content-card :deep(.md-editor-preview img) {
  max-width: 100%;
  height: auto;
  border-radius: 12px;
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
  margin: 14px 0;
  display: block;
}

.visitor-auth-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--rose-soft, rgba(156, 67, 83, 0.08));
  border: 1px dashed var(--line);
  font-size: 13px;
  color: var(--ink-soft, #5e4b43);
}

.logged-in-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.visitor-badge {
  font-weight: 600;
  color: var(--rose-deep, #9c4353);
}

.visitor-privacy {
  font-size: 12px;
  color: var(--pencil, #8a7970);
}

.guest-actions {
  display: flex;
  gap: 8px;
}

.mini-auth-btn {
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card, #fffdf9);
  color: var(--ink, #322723);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.mini-auth-btn.primary {
  background: var(--rose, #9c4353);
  border-color: var(--rose, #9c4353);
  color: #fffaf4;
}

.mini-auth-btn:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

.toc-aside {
  position: sticky;
  top: 84px;
}

.toc-card {
  padding: 18px;
  border-radius: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
  max-height: calc(100vh - 115px);
  overflow-y: auto;
}

.toc-title {
  font-family: var(--serif);
  font-size: 14px;
  font-weight: 600;
  padding-bottom: 8px;
  margin-bottom: 10px;
  border-bottom: 1px dashed var(--line);
  color: var(--ink);
}

.comments-section {
  margin-top: 40px;
}

.comment-closed {
  padding: 16px;
  border-radius: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--ink-soft);
  font-size: 14px;
}

.comment-form {
  padding: 20px;
  border-radius: 14px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 22px;
}

.reply-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--rose-soft);
  color: var(--rose-deep);
  font-size: 13px;
}

.cancel-reply-btn {
  border: none;
  background: none;
  color: var(--rose-deep);
  cursor: pointer;
  font-size: 12px;
  flex-shrink: 0;
}

.form-row-3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.form-submit-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.audit-hint {
  font-family: var(--hand);
  font-size: 12.5px;
  color: var(--pencil);
}

.comment-tree {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (max-width: 960px) {
  .post-layout {
    grid-template-columns: 1fr;
  }
  .toc-aside {
    display: none;
  }
}

@media (max-width: 640px) {
  .article-content-card {
    padding: 18px;
  }
  .form-row-3 {
    grid-template-columns: 1fr;
  }
}
</style>
