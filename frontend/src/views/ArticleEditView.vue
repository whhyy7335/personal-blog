<template>
  <div v-loading="loading" class="editor-page">
    <div class="editor-topbar page-card">
      <div class="topbar-left">
        <el-button @click="router.push('/admin/articles')">返回列表</el-button>
        <span class="save-hint">{{ autoSaveHint }}</span>
      </div>
      <div class="topbar-right">
        <el-button :loading="saving" @click="saveArticle('draft')">保存草稿</el-button>
        <el-button type="primary" :loading="saving" @click="saveArticle('published')">
          {{ form.status === 'published' ? '更新发布' : '立即发布' }}
        </el-button>
      </div>
    </div>

    <div class="editor-body">
      <div class="editor-main page-card">
        <el-input
          v-model="form.title"
          placeholder="请输入文章标题（最多 200 字）"
          maxlength="200"
          size="large"
          class="title-input"
          @blur="autoGenerateSlug"
        />

        <MdEditor
          v-model="form.content"
          style="height: 620px"
          :sanitize="sanitizeHtml"
          @on-upload-img="handleEditorUploadImg"
        />
      </div>

      <div class="editor-sidebar page-card">
        <h3>文章设置</h3>
        <el-form label-position="top">
          <el-form-item label="URL Slug" required>
            <el-input v-model="form.slug" placeholder="例如：my-first-post" />
          </el-form-item>

          <el-form-item label="文章分类">
            <el-select v-model="form.category_id" clearable placeholder="请选择分类" style="width: 100%">
              <el-option v-for="c in categories" :key="c.id" :label="c.name" :value="c.id" />
            </el-select>
          </el-form-item>

          <el-form-item label="文章标签（输入新标签按回车创建）">
            <el-select
              v-model="selectedTagValues"
              multiple
              filterable
              allow-create
              default-first-option
              placeholder="选择或输入新标签"
              style="width: 100%"
              @change="handleTagChange"
            >
              <el-option v-for="t in tags" :key="t.id" :label="t.name" :value="t.id" />
            </el-select>
          </el-form-item>

          <el-form-item label="文章摘要（留空则自动截取）">
            <el-input v-model="form.summary" type="textarea" :rows="3" maxlength="500" show-word-limit />
          </el-form-item>

          <el-form-item label="封面图 URL">
            <div class="cover-input-row">
              <el-input v-model="form.cover_image" placeholder="/uploads/..." clearable />
              <el-button @click="mediaPickerVisible = true">从媒体库选</el-button>
            </div>
            <el-image
              v-if="form.cover_image"
              :src="form.cover_image"
              fit="cover"
              class="cover-preview"
            />
          </el-form-item>

          <el-form-item label="发布策略">
            <div class="switch-list">
              <div class="switch-row">
                <span>置顶文章</span>
                <el-switch v-model="form.is_pinned" />
              </div>
              <div class="switch-row">
                <span>推荐阅读</span>
                <el-switch v-model="form.is_featured" />
              </div>
              <div class="switch-row">
                <span>允许评论</span>
                <el-switch v-model="form.allow_comment" />
              </div>
            </div>
          </el-form-item>
        </el-form>
      </div>
    </div>

    <MediaPicker v-model="mediaPickerVisible" @select="(url) => (form.cover_image = url)" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { MdEditor } from 'md-editor-v3'
import 'md-editor-v3/lib/style.css'

import { createArticleApi, getArticleApi, updateArticleApi } from '@/api/article'
import { uploadMediaApi } from '@/api/mediaAndSetting'
import {
  createTagApi,
  listCategoriesApi,
  listTagsApi,
  type CategoryItem,
  type TagItem,
} from '@/api/taxonomy'
import MediaPicker from '@/components/MediaPicker.vue'
import { sanitizeHtml, slugifyText } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const articleId = computed(() => (route.params.id ? Number(route.params.id) : null))
const draftStorageKey = computed(() =>
  articleId.value ? `blog_draft_edit_${articleId.value}` : 'blog_draft_new'
)

const loading = ref(false)
const saving = ref(false)
const mediaPickerVisible = ref(false)
const autoSaveHint = ref('草稿自动保护已就绪')

const categories = ref<CategoryItem[]>([])
const tags = ref<TagItem[]>([])
const selectedTagValues = ref<(number | string)[]>([])

const form = reactive({
  title: '',
  slug: '',
  summary: '',
  content: '',
  cover_image: '' as string | null,
  category_id: null as number | null,
  tag_ids: [] as number[],
  status: 'draft' as 'draft' | 'published',
  is_pinned: false,
  is_featured: false,
  allow_comment: true,
})

let localTimer: number | null = null
let remoteDebounceTimer: number | null = null
let isInitializing = true

function autoGenerateSlug() {
  if (!form.slug && form.title) {
    form.slug = slugifyText(form.title) || `post-${Date.now()}`
  }
}

async function handleTagChange(values: (number | string)[]) {
  const finalIds: number[] = []
  for (const val of values) {
    if (typeof val === 'number') {
      finalIds.push(val)
    } else {
      const name = String(val).trim()
      if (!name) continue
      const existing = tags.value.find((t) => t.name.toLowerCase() === name.toLowerCase())
      if (existing) {
        finalIds.push(existing.id)
      } else {
        const slug = slugifyText(name) || `tag-${Date.now()}`
        const created = await createTagApi({ name, slug, color: '#409EFF' })
        tags.value.unshift(created)
        finalIds.push(created.id)
      }
    }
  }
  const uniqueIds = Array.from(new Set(finalIds))
  selectedTagValues.value = uniqueIds
  form.tag_ids = uniqueIds
}

async function handleEditorUploadImg(files: File[], callback: (urls: string[]) => void) {
  const urls: string[] = []
  for (const file of files) {
    const uploaded = await uploadMediaApi(file)
    urls.push(uploaded.url)
  }
  callback(urls)
}

function saveLocalDraft() {
  if (!form.title && !form.content) return
  localStorage.setItem(
    draftStorageKey.value,
    JSON.stringify({
      title: form.title,
      slug: form.slug,
      summary: form.summary,
      content: form.content,
      savedAt: new Date().toLocaleTimeString(),
    })
  )
  autoSaveHint.value = `本地草稿已暂存 (${new Date().toLocaleTimeString()})`
}

async function silentSaveExistingDraft() {
  if (!articleId.value || form.status !== 'draft' || !form.title || !form.slug) return
  try {
    await updateArticleApi(articleId.value, {
      ...form,
      cover_image: form.cover_image || null,
      status: 'draft',
    })
    autoSaveHint.value = `云端草稿已自动保存 (${new Date().toLocaleTimeString()})`
  } catch {
    // Ignore background auto-save failures
  }
}

watch(
  () => [form.title, form.content, form.summary],
  () => {
    if (isInitializing) return
    if (remoteDebounceTimer) window.clearTimeout(remoteDebounceTimer)
    remoteDebounceTimer = window.setTimeout(() => {
      saveLocalDraft()
      silentSaveExistingDraft()
    }, 3000)
  }
)

async function checkRestoreLocalDraft() {
  const raw = localStorage.getItem(draftStorageKey.value)
  if (!raw) return
  try {
    const cached = JSON.parse(raw)
    if (cached.content && cached.content !== form.content) {
      await ElMessageBox.confirm(
        `检测到本地暂存草稿（${cached.savedAt}），是否恢复未保存的内容？`,
        '恢复草稿',
        { confirmButtonText: '恢复', cancelButtonText: '忽略' }
      )
      form.title = cached.title || form.title
      form.slug = cached.slug || form.slug
      form.summary = cached.summary || form.summary
      form.content = cached.content
    }
  } catch {
    localStorage.removeItem(draftStorageKey.value)
  }
}

async function loadData() {
  loading.value = true
  try {
    const [cats, tgs] = await Promise.all([listCategoriesApi(), listTagsApi()])
    categories.value = cats
    tags.value = tgs

    if (articleId.value) {
      const detail = await getArticleApi(articleId.value)
      form.title = detail.title
      form.slug = detail.slug
      form.summary = detail.summary
      form.content = detail.content
      form.cover_image = detail.cover_image
      form.category_id = detail.category_id
      form.tag_ids = detail.tag_ids
      selectedTagValues.value = [...detail.tag_ids]
      form.status = detail.status === 'published' ? 'published' : 'draft'
      form.is_pinned = detail.is_pinned
      form.is_featured = detail.is_featured
      form.allow_comment = detail.allow_comment
    } else {
      const defaultCat = cats.find((c) => c.slug === 'uncategorized')
      if (defaultCat) form.category_id = defaultCat.id
    }
    await checkRestoreLocalDraft()
  } finally {
    loading.value = false
    isInitializing = false
  }
}

async function saveArticle(targetStatus: 'draft' | 'published') {
  autoGenerateSlug()
  if (!form.title.trim()) {
    ElMessage.warning('请输入文章标题')
    return
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) {
    ElMessage.warning('Slug 仅允许小写字母、数字和连字符')
    return
  }

  saving.value = true
  try {
    const payload = {
      ...form,
      title: form.title.trim(),
      slug: form.slug.trim(),
      cover_image: form.cover_image ? form.cover_image.trim() : null,
      status: targetStatus,
    }
    if (articleId.value) {
      await updateArticleApi(articleId.value, payload)
      localStorage.removeItem(draftStorageKey.value)
      ElMessage.success(targetStatus === 'published' ? '文章已更新发布' : '草稿已保存')
    } else {
      const created = await createArticleApi(payload)
      localStorage.removeItem(draftStorageKey.value)
      ElMessage.success(targetStatus === 'published' ? '文章发布成功' : '草稿已创建')
      router.replace(`/admin/articles/${created.id}/edit`)
    }
    form.status = targetStatus
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadData()
  localTimer = window.setInterval(saveLocalDraft, 30000)
})

onUnmounted(() => {
  if (localTimer) window.clearInterval(localTimer)
  if (remoteDebounceTimer) window.clearTimeout(remoteDebounceTimer)
})
</script>

<style scoped>
.editor-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.editor-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px;
}

.topbar-left,
.topbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.save-hint {
  font-size: 12px;
  color: var(--text-secondary);
}

.editor-body {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 14px;
  align-items: start;
}

.title-input {
  margin-bottom: 14px;
}

.editor-sidebar h3 {
  margin: 0 0 14px;
  font-size: 15px;
}

.cover-input-row {
  display: flex;
  gap: 8px;
  width: 100%;
}

.cover-preview {
  margin-top: 8px;
  width: 100%;
  height: 140px;
  border-radius: 6px;
}

.switch-list {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

@media (max-width: 1024px) {
  .editor-body {
    grid-template-columns: 1fr;
  }
}
</style>
