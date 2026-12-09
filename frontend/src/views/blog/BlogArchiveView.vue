<template>
  <div class="archive-page">
    <div v-reveal class="archive-header">
      <div class="chap-header">
        <span class="chap-no">Archive</span>
        <span class="chap-en">Chronicle & Index</span>
        <i class="chap-rule" aria-hidden="true" />
      </div>
      <h1>时间归档与标签索引</h1>
      <p>按年份回看每一篇写下的手账，也可以按分类与标签快速翻阅。</p>
    </div>

    <div v-reveal="80" class="filter-panel">
      <div class="filter-group">
        <span class="group-label">分类：</span>
        <button
          class="filter-pill"
          :class="{ active: !selectedCategory }"
          @click="setFilter('category', '')"
        >
          全部
        </button>
        <button
          v-for="c in categories"
          :key="c.id"
          class="filter-pill"
          :class="{ active: selectedCategory === c.slug }"
          @click="setFilter('category', c.slug)"
        >
          {{ c.name }} ({{ c.article_count }})
        </button>
      </div>

      <div class="filter-group">
        <span class="group-label">标签：</span>
        <button
          v-for="t in tags"
          :key="t.id"
          class="filter-pill"
          :class="{ active: selectedTag === t.slug }"
          @click="setFilter('tag', selectedTag === t.slug ? '' : t.slug)"
        >
          # {{ t.name }} ({{ t.article_count }})
        </button>
      </div>
    </div>

    <div v-loading="loading" class="timeline-wrap">
      <div v-for="group in groupedByYear" :key="group.year" v-reveal class="year-block">
        <div class="year-heading">
          <span class="year-num">{{ group.year }}</span>
          <span class="year-count">{{ group.items.length }} 篇手账</span>
        </div>

        <div class="year-list">
          <div
            v-for="item in group.items"
            :key="item.id"
            class="timeline-item"
            @click="router.push(`/post/${item.slug}`)"
          >
            <span class="item-date">
              {{ formatDateTime(item.published_at || item.created_at, 'MM-DD') }}
            </span>
            <span class="item-dot" />
            <span class="item-title">{{ item.title }}</span>
            <span v-if="item.category" class="item-cat">{{ item.category.name }}</span>
          </div>
        </div>
      </div>

      <el-empty v-if="!loading && articles.length === 0" description="该筛选条件下暂无手账" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { ArticleListItem } from '@/api/article'
import {
  listPublicArticlesApi,
  listPublicCategoriesApi,
  listPublicTagsApi,
  type PublicCategory,
  type PublicTag,
} from '@/api/publicBlog'
import { formatDateTime } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const articles = ref<ArticleListItem[]>([])
const categories = ref<PublicCategory[]>([])
const tags = ref<PublicTag[]>([])

const selectedCategory = computed(() => (route.query.category as string) || '')
const selectedTag = computed(() => (route.query.tag as string) || '')

const groupedByYear = computed(() => {
  const groups = new Map<string, ArticleListItem[]>()
  for (const item of articles.value) {
    const year = (item.published_at || item.created_at || '').slice(0, 4) || '未知'
    if (!groups.has(year)) groups.set(year, [])
    groups.get(year)!.push(item)
  }
  return Array.from(groups.entries()).map(([year, items]) => ({ year, items }))
})

async function fetchArticles() {
  loading.value = true
  try {
    const res = await listPublicArticlesApi({
      page: 1,
      page_size: 50,
      category_slug: selectedCategory.value || undefined,
      tag_slug: selectedTag.value || undefined,
    })
    articles.value = res.items
  } finally {
    loading.value = false
  }
}

function setFilter(kind: 'category' | 'tag', slug: string) {
  const query: Record<string, string> = {}
  if (kind === 'category' && slug) query.category = slug
  if (kind === 'tag' && slug) query.tag = slug
  router.replace({ path: '/archive', query })
}

watch(
  () => [route.query.category, route.query.tag],
  () => {
    fetchArticles()
  }
)

onMounted(async () => {
  const [cats, tgs] = await Promise.all([listPublicCategoriesApi(), listPublicTagsApi()])
  categories.value = cats
  tags.value = tgs
  await fetchArticles()
})
</script>

<style scoped>
.archive-page {
  max-width: 900px;
  margin: 34px auto 60px;
  padding: 0 20px;
}

.archive-header h1 {
  margin: 0 0 8px;
  font-family: var(--serif);
  font-size: 28px;
}

.archive-header p {
  margin: 0 0 24px;
  font-family: var(--hand);
  font-size: 14px;
  color: var(--ink-soft);
}

.filter-panel {
  padding: 18px 20px;
  border-radius: 14px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 30px;
}

.filter-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.group-label {
  font-family: var(--serif);
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-soft);
}

.filter-pill {
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink-soft);
  padding: 4px 12px;
  border-radius: 999px;
  font-family: var(--hand);
  font-size: 12.5px;
  cursor: pointer;
  transition: transform 0.2s ease, border-color 0.2s ease, color 0.2s ease, background-color 0.2s ease;
}

.filter-pill:hover,
.filter-pill.active {
  transform: translateY(-1px);
  border-color: var(--rose);
  color: var(--rose-deep);
  background: var(--rose-soft);
}

.year-block {
  margin-bottom: 30px;
}

.year-heading {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 12px;
}

.year-num {
  font-family: var(--latin);
  font-size: 28px;
  font-weight: 600;
  color: var(--rose-deep);
}

.year-count {
  font-family: var(--hand);
  font-size: 13px;
  color: var(--pencil);
}

.year-list {
  border-left: 1.5px dashed var(--line-strong);
  margin-left: 8px;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.timeline-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 16px;
  border-radius: 10px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
  cursor: pointer;
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, box-shadow 0.24s ease;
}

.timeline-item:hover {
  transform: translateX(5px);
  border-color: var(--rose);
  box-shadow: var(--shadow-lift);
}

.item-date {
  font-family: var(--latin);
  font-size: 14px;
  color: var(--pencil);
  width: 48px;
  flex-shrink: 0;
}

.item-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--rose);
  flex-shrink: 0;
  transition: transform 0.2s ease;
}

.timeline-item:hover .item-dot {
  transform: scale(1.35);
}

.item-title {
  flex: 1;
  font-family: var(--serif);
  font-size: 15.5px;
  font-weight: 500;
}

.item-cat {
  font-family: var(--hand);
  font-size: 12px;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--rose-soft);
  color: var(--rose-deep);
}
</style>
