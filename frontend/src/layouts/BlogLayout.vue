<template>
  <div class="blog-shell">
    <header class="blog-nav" :class="{ 'is-scrolled': scrolled }">
      <div class="blog-nav-inner">
        <router-link to="/" class="nav-brand">
          <img v-if="siteInfo.site_logo" :src="siteInfo.site_logo" alt="logo" class="nav-logo" />
          <span class="nav-title">{{ siteInfo.site_title }}</span>
        </router-link>

        <nav class="nav-links">
          <router-link to="/" class="nav-link" exact-active-class="active">首页</router-link>
          <router-link to="/archive" class="nav-link" active-class="active">归档</router-link>
          <router-link to="/about" class="nav-link" active-class="active">关于</router-link>
        </nav>

        <div class="nav-actions">
          <button class="search-pill" @click="searchVisible = true" title="全局搜索 (Ctrl + K)">
            <el-icon><Search /></el-icon>
            <span class="search-text">寻文</span>
            <kbd class="kbd-hint">Ctrl K</kbd>
          </button>

          <TimeMachine />

          <button
            v-if="isCloudCommentEnabled"
            class="admin-link"
            :title="visitorAuth.isLoggedIn ? '点击退出当前读者账号' : '注册或登录读者账号'"
            @click="onVisitorNavClick"
          >
            <el-icon><User /></el-icon>
            <span class="admin-text">{{ visitorAuth.isLoggedIn ? visitorAuth.user?.username : '登录' }}</span>
          </button>

          <router-link to="/admin/dashboard" class="admin-link" title="进入管理后台">
            <el-icon><Setting /></el-icon>
            <span class="admin-text">后台</span>
          </router-link>
        </div>
      </div>
    </header>

    <main class="blog-main">
      <router-view v-slot="{ Component }">
        <Transition name="page-paper" mode="out-in">
          <component :is="Component" />
        </Transition>
      </router-view>
    </main>

    <footer class="blog-footer">
      <div class="footer-inner">
        <div class="footer-brand">{{ siteInfo.site_title }}</div>
        <div class="footer-meta">
          <span>{{ siteInfo.footer_copyright || `© ${new Date().getFullYear()} ${siteInfo.site_title}` }}</span>
          <span v-if="siteInfo.icp_number" class="footer-sep">·</span>
          <span v-if="siteInfo.icp_number">{{ siteInfo.icp_number }}</span>
        </div>
      </div>
    </footer>

    <SearchModal v-model="searchVisible" />
    <VisitorAuthModal v-if="isCloudCommentEnabled" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { isCloudCommentEnabled } from '@/api/commentCloud'
import SearchModal from '@/components/blog/SearchModal.vue'
import TimeMachine from '@/components/blog/TimeMachine.vue'
import VisitorAuthModal from '@/components/blog/VisitorAuthModal.vue'
import { useDayCycle } from '@/composables/useDayCycle'
import { usePublicSite } from '@/composables/usePublicSite'
import { useVisitorAuthStore } from '@/stores/visitorAuth'

useDayCycle()
const { siteInfo, loadSiteInfo } = usePublicSite()
const visitorAuth = useVisitorAuthStore()
const searchVisible = ref(false)
const scrolled = ref(false)

async function onVisitorNavClick() {
  if (!visitorAuth.isLoggedIn) {
    visitorAuth.openRegister()
    return
  }
  await ElMessageBox.confirm(`当前登录为 @${visitorAuth.user?.username}，是否退出登录？`, '读者账号', {
    confirmButtonText: '退出登录',
    cancelButtonText: '继续浏览',
    type: 'info',
  })
  visitorAuth.logout()
  ElMessage.success('已退出读者账号')
}

function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchVisible.value = !searchVisible.value
  }
}

function onScroll() {
  scrolled.value = window.scrollY > 18
}

onMounted(() => {
  loadSiteInfo()
  if (isCloudCommentEnabled && visitorAuth.token) {
    void visitorAuth.refreshMe()
  }
  onScroll()
  window.addEventListener('keydown', onGlobalKeydown)
  window.addEventListener('scroll', onScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  window.removeEventListener('scroll', onScroll)
})
</script>

<style scoped>
.blog-nav {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--nav-bg);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid transparent;
  transition: background-color var(--day-transition) ease, border-color 0.3s ease, box-shadow 0.3s ease;
}

.blog-nav.is-scrolled {
  border-bottom-color: var(--line);
  box-shadow: 0 4px 20px rgba(60, 40, 25, 0.06);
}

.blog-nav-inner {
  max-width: 1120px;
  margin: 0 auto;
  height: 62px;
  padding: 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.nav-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--ink);
  font-family: var(--serif);
  font-weight: 700;
  font-size: 18px;
  letter-spacing: 0.06em;
}

.nav-logo {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  object-fit: cover;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 28px;
}

.nav-link {
  position: relative;
  padding: 6px 2px;
  text-decoration: none;
  font-family: var(--serif);
  font-size: 15px;
  letter-spacing: 0.08em;
  color: var(--ink-soft);
  transition: color 0.22s ease;
}

.nav-link::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  border-radius: 2px;
  background: var(--rose);
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.nav-link:hover,
.nav-link.active {
  color: var(--rose-deep);
}

.nav-link:hover::after,
.nav-link.active::after {
  transform: scaleX(1);
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-pill,
.admin-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card-glass);
  color: var(--ink-soft);
  font-family: var(--serif);
  font-size: 13px;
  cursor: pointer;
  text-decoration: none;
  transition: border-color 0.22s ease, color 0.22s ease, transform 0.2s ease;
}

.search-pill:hover,
.admin-link:hover {
  border-color: var(--rose);
  color: var(--rose-deep);
  transform: translateY(-1px);
}

.kbd-hint {
  font-family: var(--latin);
  font-size: 11px;
  padding: 0 5px;
  border-radius: 4px;
  border: 1px solid var(--line);
  opacity: 0.85;
}

.blog-main {
  min-height: calc(100vh - 150px);
}

.blog-footer {
  border-top: 1px solid var(--line);
  padding: 32px 20px;
  text-align: center;
  color: var(--ink-soft);
}

.footer-inner {
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
}

.footer-brand {
  font-family: var(--serif);
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
  letter-spacing: 0.08em;
}

.footer-meta {
  font-size: 12px;
}

.footer-sep {
  margin: 0 8px;
}

@media (max-width: 760px) {
  .search-text,
  .kbd-hint,
  .admin-text,
  .nav-title {
    display: none;
  }
  .nav-links {
    gap: 16px;
  }
}
</style>
