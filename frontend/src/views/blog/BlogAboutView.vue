<template>
  <div class="about-page">
    <div v-reveal class="about-hero">
      <div class="about-identity">
        <div class="polaroid-avatar">
          <img
            v-if="siteInfo.blogger_avatar"
            :src="siteInfo.blogger_avatar"
            alt="avatar"
            class="about-avatar"
          />
          <div v-else class="about-avatar-fallback">
            {{ (siteInfo.blogger_nickname || '博').slice(0, 1) }}
          </div>
        </div>
        <div>
          <h1>{{ siteInfo.blogger_nickname }}</h1>
          <p class="about-subtitle">{{ siteInfo.site_subtitle }}</p>
        </div>
      </div>

      <SleepyStatusCard :status="siteInfo.blogger_status" />
    </div>

    <div v-reveal="80" class="about-card">
      <div class="chap-header">
        <span class="chap-no">01</span>
        <span class="chap-en">About This Space</span>
        <i class="chap-rule" aria-hidden="true" />
      </div>

      <p class="about-bio">
        {{ siteInfo.blogger_bio || '热爱技术与记录的独立开发者。' }}
      </p>
      <p v-if="siteInfo.site_description" class="about-desc">
        {{ siteInfo.site_description }}
      </p>

      <div class="stats-row">
        <div class="stat-box">
          <div class="stat-num">{{ articleCount }}</div>
          <div class="stat-label">已发布手账</div>
        </div>
        <div class="stat-box">
          <div class="stat-num">{{ categoryCount }}</div>
          <div class="stat-label">书签分类</div>
        </div>
        <div class="stat-box">
          <div class="stat-num">{{ tagCount }}</div>
          <div class="stat-label">话题贴纸</div>
        </div>
      </div>

      <div class="chap-header" style="margin-top: 30px">
        <span class="chap-no">02</span>
        <span class="chap-en">Find Me</span>
        <i class="chap-rule" aria-hidden="true" />
      </div>

      <div class="social-links">
        <a
          v-if="siteInfo.social_links.github"
          :href="siteInfo.social_links.github"
          target="_blank"
          rel="noopener noreferrer"
          class="pen-link"
        >
          <span>GitHub</span>
          <span class="pen-arrow">→</span>
        </a>
        <a
          v-if="siteInfo.social_links.email"
          :href="`mailto:${siteInfo.social_links.email}`"
          class="pen-link"
        >
          <span>Email: {{ siteInfo.social_links.email }}</span>
          <span class="pen-arrow">→</span>
        </a>
        <a
          v-if="siteInfo.social_links.website"
          :href="siteInfo.social_links.website"
          target="_blank"
          rel="noopener noreferrer"
          class="pen-link"
        >
          <span>个人主页</span>
          <span class="pen-arrow">→</span>
        </a>
        <a
          v-if="siteInfo.social_links.twitter"
          :href="siteInfo.social_links.twitter"
          target="_blank"
          rel="noopener noreferrer"
          class="pen-link"
        >
          <span>X / Twitter</span>
          <span class="pen-arrow">→</span>
        </a>
        <a
          v-if="siteInfo.social_links.reddit"
          :href="siteInfo.social_links.reddit"
          target="_blank"
          rel="noopener noreferrer"
          class="pen-link"
        >
          <span>Reddit</span>
          <span class="pen-arrow">→</span>
        </a>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  listPublicArticlesApi,
  listPublicCategoriesApi,
  listPublicTagsApi,
} from '@/api/publicBlog'
import SleepyStatusCard from '@/components/blog/SleepyStatusCard.vue'
import { usePublicSite } from '@/composables/usePublicSite'

const { siteInfo, loadSiteInfo } = usePublicSite()
const articleCount = ref(0)
const categoryCount = ref(0)
const tagCount = ref(0)

onMounted(async () => {
  await loadSiteInfo()
  const [arts, cats, tgs] = await Promise.all([
    listPublicArticlesApi({ page: 1, page_size: 1 }),
    listPublicCategoriesApi(),
    listPublicTagsApi(),
  ])
  articleCount.value = arts.total
  categoryCount.value = cats.length
  tagCount.value = tgs.length
})
</script>

<style scoped>
.about-page {
  max-width: 840px;
  margin: 36px auto 64px;
  padding: 0 20px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.about-hero {
  padding: 28px;
  border-radius: 16px;
  background: var(--paper-2);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 22px;
  flex-wrap: wrap;
}

.about-identity {
  display: flex;
  align-items: center;
  gap: 18px;
}

.polaroid-avatar {
  padding: 5px 5px 12px;
  border-radius: 6px;
  background: var(--card);
  box-shadow: var(--shadow-paper);
  transform: rotate(-2deg);
}

.about-avatar,
.about-avatar-fallback {
  width: 68px;
  height: 68px;
  border-radius: 3px;
  object-fit: cover;
}

.about-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, var(--rose) 0%, var(--rose-deep) 100%);
  color: #fbf3ea;
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 700;
}

.about-identity h1 {
  margin: 0 0 4px;
  font-family: var(--serif);
  font-size: 26px;
  color: var(--ink);
}

.about-subtitle {
  margin: 0;
  font-family: var(--hand);
  font-size: 14px;
  color: var(--ink-soft);
}

.about-card {
  padding: 28px 30px;
  border-radius: 16px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
}

.about-bio {
  margin: 0 0 10px;
  font-family: var(--serif);
  font-size: 16px;
  line-height: 1.9;
  color: var(--ink);
}

.about-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.8;
  color: var(--ink-soft);
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-top: 22px;
}

.stat-box {
  padding: 16px;
  border-radius: 12px;
  background: var(--paper);
  border: 1px dashed var(--line-strong);
  text-align: center;
}

.stat-num {
  font-family: var(--latin);
  font-size: 28px;
  font-weight: 600;
  color: var(--rose-deep);
}

.stat-label {
  font-family: var(--hand);
  font-size: 12.5px;
  color: var(--ink-soft);
  margin-top: 2px;
}

.social-links {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
}
</style>
