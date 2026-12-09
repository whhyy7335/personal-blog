<template>
  <div class="blog-home">
    <SkyHero>
      <div class="hero-content">
        <div class="hero-left">
          <div class="hero-intro">
            <h1 class="hero-title">{{ siteInfo.site_title }}</h1>
            <p class="hero-subtitle">
              {{ siteInfo.site_subtitle || '有自己的日子，也把你放在心上。' }}
            </p>
            <p v-if="siteInfo.blogger_bio" class="hero-bio">{{ siteInfo.blogger_bio }}</p>
          </div>

          <div class="hero-actions">
            <a href="#journal" class="paint-btn">翻开手账</a>
            <router-link to="/about" class="pen-link">
              <span>关于博主</span>
              <span class="pen-arrow">→</span>
            </router-link>
          </div>
        </div>

        <div class="hero-right">
          <SleepyStatusCard :status="siteInfo.blogger_status" />
        </div>
      </div>
    </SkyHero>

    <div id="journal" class="home-container">
      <div class="main-column">
        <div v-if="activeFilterLabel" class="filter-banner">
          <span>当前翻阅：<strong>{{ activeFilterLabel }}</strong></span>
          <button class="clear-filter-btn" @click="clearFilters">回到全部</button>
        </div>

        <div v-loading="loading" class="articles-flow">
          <template v-if="featuredPost">
            <div v-reveal class="chap-header">
              <span class="chap-no">01</span>
              <span class="chap-en">Featured Note</span>
              <i class="chap-rule" aria-hidden="true" />
            </div>

            <article
              v-reveal="40"
              class="featured-split"
              :class="{ 'no-cover': !featuredPost.cover_image }"
              @click="router.push(`/post/${featuredPost.slug}`)"
            >
              <div v-if="featuredPost.cover_image" class="featured-cover">
                <img :src="featuredPost.cover_image" :alt="featuredPost.title" />
              </div>
              <div class="featured-body">
                <div>
                  <div class="post-badges">
                    <span class="pin-badge">置顶精选</span>
                    <span v-if="featuredPost.category" class="cat-badge">
                      {{ featuredPost.category.name }}
                    </span>
                  </div>
                  <h2 class="featured-title">{{ featuredPost.title }}</h2>
                  <p class="featured-summary">{{ featuredPost.summary }}</p>
                </div>
                <div class="post-footer">
                  <div class="post-tags">
                    <span v-for="tag in featuredPost.tags" :key="tag.id" class="tag-pill">
                      # {{ tag.name }}
                    </span>
                  </div>
                  <div class="post-meta">
                    <span>{{ formatDateTime(featuredPost.published_at || featuredPost.created_at, 'YYYY.MM.DD') }}</span>
                    <span>·</span>
                    <span>{{ featuredPost.view_count }} 阅</span>
                    <span>·</span>
                    <span>{{ featuredPost.comment_count }} 笺</span>
                  </div>
                </div>
              </div>
            </article>
          </template>

          <div v-if="regularPosts.length > 0" class="journal-section">
            <div v-reveal class="chap-header">
              <span class="chap-no">{{ featuredPost ? '02' : '01' }}</span>
              <span class="chap-en">Daily Journal</span>
              <i class="chap-rule" aria-hidden="true" />
            </div>

            <div class="journal-list">
              <article
                v-for="(post, idx) in regularPosts"
                :key="post.id"
                v-reveal="idx * 55"
                class="journal-row"
                @click="router.push(`/post/${post.slug}`)"
              >
                <div class="journal-date-col">
                  <span class="j-day">{{ formatDateTime(post.published_at || post.created_at, 'DD') }}</span>
                  <span class="j-ym">{{ formatDateTime(post.published_at || post.created_at, 'YYYY.MM') }}</span>
                </div>

                <div class="journal-main">
                  <div class="post-badges">
                    <span v-if="post.is_pinned" class="pin-badge">置顶</span>
                    <span v-if="post.category" class="cat-badge">{{ post.category.name }}</span>
                  </div>
                  <h3 class="post-title">{{ post.title }}</h3>
                  <p class="post-summary">{{ post.summary }}</p>
                  <div class="post-footer">
                    <div class="post-tags">
                      <span v-for="tag in post.tags" :key="tag.id" class="tag-pill">
                        # {{ tag.name }}
                      </span>
                    </div>
                    <div class="post-meta">
                      <span>{{ post.view_count }} 阅</span>
                      <span>·</span>
                      <span>{{ post.comment_count }} 笺</span>
                      <span class="read-more-arrow">→</span>
                    </div>
                  </div>
                </div>

                <div v-if="post.cover_image" class="post-thumb">
                  <img :src="post.cover_image" :alt="post.title" />
                </div>
              </article>
            </div>
          </div>

          <el-empty v-if="!loading && articles.length === 0" description="书页尚空，写下第一篇手账吧" />

          <div v-if="total > pageSize" class="pagination-wrap">
            <el-pagination
              v-model:current-page="page"
              :page-size="pageSize"
              :total="total"
              background
              layout="prev, pager, next"
              @current-change="fetchArticles"
            />
          </div>
        </div>
      </div>

      <aside class="side-column">
        <div v-reveal="50" class="side-card">
          <h4 class="side-title">书签分类</h4>
          <div class="cat-list">
            <button
              class="cat-tab"
              :class="{ active: !categorySlug }"
              @click="selectCategory('')"
            >
              <span>全部手账</span>
              <span class="tab-mark">✦</span>
            </button>
            <button
              v-for="c in categories"
              :key="c.id"
              class="cat-tab"
              :class="{ active: categorySlug === c.slug }"
              @click="selectCategory(c.slug)"
            >
              <span>{{ c.name }}</span>
              <span class="count-chip">{{ c.article_count }}</span>
            </button>
          </div>
        </div>

        <div v-reveal="100" class="side-card">
          <h4 class="side-title">话题贴纸</h4>
          <div class="tag-cloud">
            <button
              v-for="t in tags"
              :key="t.id"
              class="cloud-tag"
              :class="{ active: tagSlug === t.slug }"
              @click="selectTag(t.slug)"
            >
              # {{ t.name }} ({{ t.article_count }})
            </button>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { ArticleListItem } from '@/api/article'
import {
  listPublicArticlesApi,
  listPublicCategoriesApi,
  listPublicTagsApi,
  type PublicCategory,
  type PublicTag,
} from '@/api/publicBlog'
import SkyHero from '@/components/blog/SkyHero.vue'
import SleepyStatusCard from '@/components/blog/SleepyStatusCard.vue'
import { usePublicSite } from '@/composables/usePublicSite'
import { formatDateTime } from '@/utils/format'

const router = useRouter()
const { siteInfo, loadSiteInfo } = usePublicSite()

const loading = ref(true)
const articles = ref<ArticleListItem[]>([])
const categories = ref<PublicCategory[]>([])
const tags = ref<PublicTag[]>([])
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const categorySlug = ref('')
const tagSlug = ref('')

const featuredPost = computed(() => {
  if (page.value !== 1 || categorySlug.value || tagSlug.value) return null
  return articles.value.find((a) => a.is_pinned) || articles.value[0] || null
})

const regularPosts = computed(() => {
  if (!featuredPost.value) return articles.value
  return articles.value.filter((a) => a.id !== featuredPost.value!.id)
})

const activeFilterLabel = computed(() => {
  if (categorySlug.value) {
    return categories.value.find((c) => c.slug === categorySlug.value)?.name || categorySlug.value
  }
  if (tagSlug.value) {
    return `# ${tags.value.find((t) => t.slug === tagSlug.value)?.name || tagSlug.value}`
  }
  return ''
})

async function fetchArticles() {
  loading.value = true
  try {
    const res = await listPublicArticlesApi({
      page: page.value,
      page_size: pageSize.value,
      category_slug: categorySlug.value || undefined,
      tag_slug: tagSlug.value || undefined,
    })
    articles.value = res.items
    total.value = res.total
  } finally {
    loading.value = false
  }
}

async function initHome() {
  const info = await loadSiteInfo()
  pageSize.value = info.posts_per_page || 10
  const [cats, tgs] = await Promise.all([listPublicCategoriesApi(), listPublicTagsApi()])
  categories.value = cats
  tags.value = tgs
  await fetchArticles()
}

function selectCategory(slug: string) {
  categorySlug.value = slug
  tagSlug.value = ''
  page.value = 1
  fetchArticles()
}

function selectTag(slug: string) {
  tagSlug.value = tagSlug.value === slug ? '' : slug
  categorySlug.value = ''
  page.value = 1
  fetchArticles()
}

function clearFilters() {
  categorySlug.value = ''
  tagSlug.value = ''
  page.value = 1
  fetchArticles()
}

onMounted(initHome)
</script>

<style scoped>
.hero-content {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 28px;
  flex-wrap: wrap;
}

.hero-left {
  flex: 1;
  min-width: 290px;
  max-width: 560px;
}

.hero-title {
  margin: 0;
  font-family: var(--serif);
  font-size: clamp(32px, 4vw, 46px);
  font-weight: 700;
  line-height: 1.24;
  letter-spacing: 0.05em;
  color: var(--ink);
  animation: hero-fade 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.05s both;
}

.hero-subtitle {
  margin: 12px 0 0;
  font-family: var(--serif);
  font-size: 17px;
  font-weight: 500;
  color: var(--ink);
  opacity: 0.92;
  animation: hero-fade 0.7s ease 0.2s both;
}

.hero-bio {
  margin: 8px 0 0;
  font-family: var(--hand);
  font-size: 14.5px;
  color: var(--ink-soft);
  animation: hero-fade 0.7s ease 0.32s both;
}

.hero-actions {
  margin-top: 26px;
  display: flex;
  align-items: center;
  gap: 24px;
  flex-wrap: wrap;
  animation: hero-fade 0.7s ease 0.38s both;
}

.hero-right {
  animation: hero-fade 0.8s ease 0.3s both;
}

@keyframes hero-fade {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.home-container {
  width: 100%;
  max-width: 1120px;
  margin: 26px auto 72px;
  padding: 0 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 268px;
  gap: 32px;
  align-items: start;
}

.filter-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  margin-bottom: 18px;
  border-radius: 10px;
  background: var(--card);
  border: 1px dashed var(--line-strong);
  font-family: var(--hand);
  font-size: 14px;
}

.clear-filter-btn {
  border: none;
  background: var(--rose-soft);
  color: var(--rose-deep);
  padding: 4px 12px;
  border-radius: 999px;
  font-family: var(--serif);
  font-size: 12px;
  cursor: pointer;
}

/* ── 01 Featured Asymmetric Magazine Split Card ── */
.featured-split {
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  border-radius: 16px;
  overflow: hidden;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
  margin-bottom: 42px;
  cursor: pointer;
  transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.38s ease,
    border-color 0.25s ease;
}

.featured-split.no-cover {
  grid-template-columns: 1fr;
}

.featured-split:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-lift);
  border-color: var(--rose);
}

.featured-cover {
  overflow: hidden;
  min-height: 260px;
}

.featured-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}

.featured-split:hover .featured-cover img {
  transform: scale(1.045);
}

.featured-body {
  padding: 28px 30px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.featured-title {
  margin: 14px 0 12px;
  font-family: var(--serif);
  font-size: 22px;
  font-weight: 700;
  line-height: 1.42;
  color: var(--ink);
  transition: color 0.2s ease;
}

.featured-split:hover .featured-title {
  color: var(--rose-deep);
}

.featured-summary {
  margin: 0 0 20px;
  font-size: 14px;
  line-height: 1.82;
  color: var(--ink-soft);
}

/* ── 02 Daily Journal: Refined Hairline Editorial Rows ── */
.journal-list {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 16px;
  box-shadow: var(--shadow-paper);
  overflow: hidden;
}

.journal-row {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 22px;
  padding: 24px 26px;
  cursor: pointer;
  border-bottom: 1px solid var(--line);
  transition: background-color 0.25s ease;
}

.journal-row:last-child {
  border-bottom: none;
}

.journal-row::before {
  content: '';
  position: absolute;
  left: 0;
  top: 18px;
  bottom: 18px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--rose);
  transform: scaleY(0);
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.journal-row:hover {
  background-color: var(--rose-tint);
}

.journal-row:hover::before {
  transform: scaleY(1);
}

.journal-date-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 58px;
  padding-top: 2px;
  flex-shrink: 0;
}

.j-day {
  font-family: var(--latin);
  font-size: 28px;
  font-weight: 600;
  line-height: 1;
  color: var(--rose-deep);
}

.j-ym {
  font-family: var(--latin);
  font-size: 12px;
  color: var(--pencil);
  margin-top: 4px;
}

.journal-main {
  flex: 1;
  min-width: 0;
}

.post-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.pin-badge {
  font-family: var(--hand);
  font-size: 12px;
  padding: 1px 9px;
  border-radius: 999px;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.cat-badge {
  font-family: var(--serif);
  font-size: 12px;
  padding: 1px 9px;
  border-radius: 6px;
  background: var(--paper-2);
  color: var(--ink-soft);
}

.post-title {
  margin: 8px 0 8px;
  font-family: var(--serif);
  font-size: 19px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--ink);
  transition: color 0.2s ease;
}

.journal-row:hover .post-title {
  color: var(--rose-deep);
}

.post-summary {
  margin: 0 0 14px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--ink-soft);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.post-thumb {
  width: 136px;
  height: 98px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  align-self: center;
  border: 1px solid var(--line);
}

.post-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}

.journal-row:hover .post-thumb img {
  transform: scale(1.06);
}

.post-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.post-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.tag-pill {
  font-family: var(--hand);
  font-size: 12px;
  padding: 2px 9px;
  border-radius: 6px;
  color: var(--ink-soft);
  background: var(--paper-2);
  border: 1px solid var(--line);
}

.post-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--latin);
  font-size: 13.5px;
  color: var(--pencil);
}

.read-more-arrow {
  margin-left: 4px;
  color: var(--rose);
  transition: transform 0.25s ease;
}

.journal-row:hover .read-more-arrow {
  transform: translateX(5px);
}

/* ── Right Editorial Sidebar ── */
.side-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  position: sticky;
  top: 84px;
}

.side-card {
  padding: 20px 20px 18px;
  border-radius: 14px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
}

.side-title {
  margin: 0 0 14px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line);
  font-family: var(--serif);
  font-size: 15px;
  color: var(--ink);
  letter-spacing: 0.06em;
}

.cat-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.cat-tab {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ink-soft);
  font-family: var(--hand);
  font-size: 14px;
  cursor: pointer;
  transition: transform 0.2s ease, background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

.cat-tab:hover {
  transform: translateX(4px);
  color: var(--ink);
  background: var(--paper-2);
}

.cat-tab.active {
  background: var(--rose-soft);
  color: var(--rose-deep);
  border-color: rgba(168, 71, 90, 0.28);
}

.count-chip,
.tab-mark {
  font-family: var(--latin);
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink-soft);
}

.tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cloud-tag {
  border: 1px solid var(--line);
  padding: 4px 11px;
  border-radius: 999px;
  font-family: var(--hand);
  font-size: 12.5px;
  cursor: pointer;
  background: var(--paper);
  color: var(--ink-soft);
  transition: transform 0.2s ease, border-color 0.2s ease, color 0.2s ease, background-color 0.2s ease;
}

.cloud-tag:hover,
.cloud-tag.active {
  transform: translateY(-2px);
  border-color: var(--rose);
  color: var(--rose-deep);
  background: var(--rose-soft);
}

@media (max-width: 820px) {
  .home-container {
    grid-template-columns: 1fr;
  }
  .side-column {
    position: static;
  }
}

@media (max-width: 720px) {
  .featured-split {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .journal-row {
    flex-direction: column;
    gap: 12px;
  }
  .journal-date-col {
    flex-direction: row;
    gap: 8px;
    align-items: baseline;
  }
  .post-thumb {
    width: 100%;
    height: 170px;
  }
}
</style>
