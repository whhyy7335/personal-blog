<template>
  <div class="page-card">
    <el-tabs v-model="activeStatus" @tab-change="handleTabChange">
      <el-tab-pane label="全部（不含回收站）" name="" />
      <el-tab-pane label="已发布" name="published" />
      <el-tab-pane label="草稿" name="draft" />
      <el-tab-pane label="回收站" name="trashed" />
    </el-tabs>

    <div class="page-toolbar">
      <div class="toolbar-left">
        <el-input
          v-model="query.keyword"
          placeholder="搜索标题或摘要"
          clearable
          style="width: 220px"
          @keyup.enter="searchResetPage"
          @clear="searchResetPage"
        />
        <el-select
          v-model="query.category_id"
          placeholder="全部分类"
          clearable
          style="width: 150px"
          @change="searchResetPage"
        >
          <el-option v-for="c in categories" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
        <el-select
          v-model="query.tag_id"
          placeholder="全部标签"
          clearable
          style="width: 150px"
          @change="searchResetPage"
        >
          <el-option v-for="t in tags" :key="t.id" :label="t.name" :value="t.id" />
        </el-select>
        <el-button @click="searchResetPage">筛选</el-button>
      </div>

      <div class="toolbar-right">
        <el-button type="primary" @click="router.push('/admin/articles/new')">写新文章</el-button>
      </div>
    </div>

    <div v-if="selectedIds.length > 0" class="batch-bar">
      <span>已选择 {{ selectedIds.length }} 项：</span>
      <el-button v-if="activeStatus !== 'trashed'" size="small" @click="runBatch('publish')">批量发布</el-button>
      <el-button v-if="activeStatus !== 'trashed'" size="small" @click="runBatch('draft')">批量撤回草稿</el-button>
      <el-button v-if="activeStatus !== 'trashed'" size="small" type="warning" @click="runBatch('trash')">
        移入回收站
      </el-button>
      <el-button v-if="activeStatus === 'trashed'" size="small" type="primary" @click="runBatch('restore')">
        批量恢复
      </el-button>
      <el-button v-if="activeStatus === 'trashed'" size="small" type="danger" @click="runBatch('delete')">
        彻底删除
      </el-button>
    </div>

    <el-table v-loading="loading" :data="items" stripe @selection-change="onSelectionChange">
      <el-table-column type="selection" width="46" />
      <el-table-column label="封面" width="84">
        <template #default="{ row }">
          <el-image v-if="row.cover_image" :src="row.cover_image" fit="cover" class="cover-thumb" />
          <span v-else class="no-cover">-</span>
        </template>
      </el-table-column>
      <el-table-column label="标题" min-width="220">
        <template #default="{ row }">
          <div class="title-cell">
            <el-tag v-if="row.is_pinned" size="small" type="danger">置顶</el-tag>
            <el-tag v-if="row.is_featured" size="small" type="warning">推荐</el-tag>
            <span class="article-title">{{ row.title }}</span>
          </div>
          <div class="slug-sub">/{{ row.slug }}</div>
        </template>
      </el-table-column>
      <el-table-column label="分类" width="120">
        <template #default="{ row }">{{ row.category?.name || '-' }}</template>
      </el-table-column>
      <el-table-column label="标签" min-width="150">
        <template #default="{ row }">
          <el-tag
            v-for="tag in row.tags"
            :key="tag.id"
            :color="tag.color"
            effect="dark"
            size="small"
            style="border: none; margin-right: 4px"
          >
            {{ tag.name }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="95">
        <template #default="{ row }">
          <el-tag :type="statusTagType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="view_count" label="阅读" width="75" />
      <el-table-column prop="comment_count" label="评论" width="75" />
      <el-table-column label="更新时间" width="165">
        <template #default="{ row }">{{ formatDateTime(row.updated_at) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <template v-if="row.status !== 'trashed'">
            <el-button size="small" type="primary" text @click="router.push(`/admin/articles/${row.id}/edit`)">
              编辑
            </el-button>
            <el-button
              size="small"
              type="success"
              text
              @click="changeStatus(row.id, row.status === 'published' ? 'draft' : 'published')"
            >
              {{ row.status === 'published' ? '撤回' : '发布' }}
            </el-button>
            <el-button size="small" type="danger" text @click="changeStatus(row.id, 'trashed')">
              回收站
            </el-button>
          </template>
          <template v-else>
            <el-button size="small" type="primary" text @click="changeStatus(row.id, 'draft')">
              恢复草稿
            </el-button>
            <el-button size="small" type="danger" text @click="hardDelete(row)">永久删除</el-button>
          </template>
        </template>
      </el-table-column>
    </el-table>

    <div class="pagination-wrap">
      <el-pagination
        v-model:current-page="query.page"
        v-model:page-size="query.page_size"
        :total="total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        @current-change="fetchArticles"
        @size-change="searchResetPage"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  batchArticlesApi,
  deleteArticleApi,
  listArticlesApi,
  patchArticleStatusApi,
  type ArticleListItem,
  type ArticleStatus,
  type BatchArticleAction,
} from '@/api/article'
import { listCategoriesApi, listTagsApi, type CategoryItem, type TagItem } from '@/api/taxonomy'
import { formatDateTime } from '@/utils/format'

const router = useRouter()
const loading = ref(false)
const activeStatus = ref<ArticleStatus | ''>('')
const items = ref<ArticleListItem[]>([])
const total = ref(0)
const selectedIds = ref<number[]>([])
const categories = ref<CategoryItem[]>([])
const tags = ref<TagItem[]>([])

const query = reactive({
  page: 1,
  page_size: 10,
  keyword: '',
  category_id: null as number | null,
  tag_id: null as number | null,
})

function statusLabel(s: ArticleStatus) {
  return { published: '已发布', draft: '草稿', trashed: '回收站' }[s]
}

function statusTagType(s: ArticleStatus) {
  return ({ published: 'success', draft: 'info', trashed: 'danger' } as const)[s]
}

async function fetchMeta() {
  const [cats, tgs] = await Promise.all([listCategoriesApi(), listTagsApi()])
  categories.value = cats
  tags.value = tgs
}

async function fetchArticles() {
  loading.value = true
  try {
    const res = await listArticlesApi({
      page: query.page,
      page_size: query.page_size,
      keyword: query.keyword.trim() || undefined,
      status: activeStatus.value,
      category_id: query.category_id,
      tag_id: query.tag_id,
    })
    items.value = res.items
    total.value = res.total
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchMeta()
  fetchArticles()
})

function handleTabChange() {
  selectedIds.value = []
  searchResetPage()
}

function searchResetPage() {
  query.page = 1
  fetchArticles()
}

function onSelectionChange(rows: ArticleListItem[]) {
  selectedIds.value = rows.map((r) => r.id)
}

async function changeStatus(id: number, status: ArticleStatus) {
  await patchArticleStatusApi(id, status)
  ElMessage.success('状态已更新')
  fetchArticles()
}

async function hardDelete(row: ArticleListItem) {
  await ElMessageBox.confirm(`确认永久删除文章「${row.title}」吗？此操作不可恢复！`, '永久删除确认', {
    type: 'warning',
  })
  await deleteArticleApi(row.id)
  ElMessage.success('文章已永久删除')
  fetchArticles()
}

async function runBatch(action: BatchArticleAction) {
  if (action === 'delete') {
    await ElMessageBox.confirm(`确认永久删除选中的 ${selectedIds.value.length} 篇文章吗？`, '批量永久删除', {
      type: 'warning',
    })
  }
  await batchArticlesApi(selectedIds.value, action)
  ElMessage.success('批量操作完成')
  selectedIds.value = []
  fetchArticles()
}
</script>

<style scoped>
.batch-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  margin-bottom: 12px;
  background: #eff6ff;
  border-radius: 6px;
  font-size: 13px;
}

.cover-thumb {
  width: 60px;
  height: 38px;
  border-radius: 4px;
}

.no-cover {
  color: var(--text-secondary);
}

.title-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.article-title {
  font-weight: 500;
}

.slug-sub {
  font-size: 12px;
  color: var(--text-secondary);
}
</style>
