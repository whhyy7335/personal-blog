<template>
  <el-dialog
    :model-value="modelValue"
    width="560px"
    :show-close="false"
    class="search-dialog"
    @update:model-value="$emit('update:modelValue', $event)"
    @opened="focusInput"
  >
    <div class="search-box">
      <el-input
        ref="inputRef"
        v-model="keyword"
        size="large"
        placeholder="搜索文章标题或摘要...（Esc 关闭）"
        prefix-icon="Search"
        clearable
        @input="onInput"
      />
    </div>

    <div v-loading="loading" class="search-results">
      <template v-if="results.length > 0">
        <div
          v-for="item in results"
          :key="item.id"
          class="search-item"
          @click="goToPost(item.slug)"
        >
          <div class="search-item-title">{{ item.title }}</div>
          <div class="search-item-meta">
            <span>{{ item.category?.name || '未分类' }}</span>
            <span>·</span>
            <span>{{ formatDateTime(item.published_at || item.created_at, 'YYYY-MM-DD') }}</span>
          </div>
          <div v-if="item.summary" class="search-item-summary">{{ item.summary }}</div>
        </div>
      </template>
      <el-empty
        v-else-if="keyword.trim() && !loading"
        description="没有找到匹配的文章"
        :image-size="60"
      />
      <div v-else class="search-tip">输入关键词即可实时检索已发布文章</div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { InputInstance } from 'element-plus'
import type { ArticleListItem } from '@/api/article'
import { listPublicArticlesApi } from '@/api/publicBlog'
import { formatDateTime } from '@/utils/format'

defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', val: boolean): void }>()

const router = useRouter()
const inputRef = ref<InputInstance>()
const keyword = ref('')
const loading = ref(false)
const results = ref<ArticleListItem[]>([])
let timer: number | null = null

function focusInput() {
  inputRef.value?.focus()
}

function onInput() {
  if (timer) window.clearTimeout(timer)
  const q = keyword.value.trim()
  if (!q) {
    results.value = []
    return
  }
  timer = window.setTimeout(async () => {
    loading.value = true
    try {
      const res = await listPublicArticlesApi({ keyword: q, page: 1, page_size: 8 })
      results.value = res.items
    } finally {
      loading.value = false
    }
  }, 260)
}

function goToPost(slug: string) {
  emit('update:modelValue', false)
  router.push(`/post/${slug}`)
}
</script>

<style scoped>
.search-box {
  margin-bottom: 12px;
}

.search-results {
  max-height: 380px;
  overflow-y: auto;
}

.search-item {
  padding: 12px 14px;
  border-radius: 10px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.search-item:hover {
  background-color: rgba(59, 130, 246, 0.08);
}

.search-item-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.search-item-meta {
  display: flex;
  gap: 6px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin: 4px 0;
}

.search-item-summary {
  font-size: 13px;
  color: var(--el-text-color-regular);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.search-tip {
  text-align: center;
  padding: 28px 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
</style>
