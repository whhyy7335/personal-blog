import { ref } from 'vue'
import type { SiteSettings } from '@/api/mediaAndSetting'
import { getPublicSiteInfoApi, getPublicStatusApi } from '@/api/publicBlog'

const siteInfo = ref<SiteSettings>({
  site_title: '我的个人博客',
  site_subtitle: '记录技术思考与生活点滴',
  site_description: '',
  site_logo: '',
  site_favicon: '',
  footer_copyright: '© 2026 Personal Blog',
  icp_number: '',
  blogger_nickname: '博主',
  blogger_avatar: '',
  blogger_bio: '',
  social_links: {
    github: 'https://github.com/whhyy7335',
    email: '',
    twitter: 'https://x.com/whhyy709',
    reddit: 'https://www.reddit.com/user/Novel_Review2687/',
    website: '',
  },
  blogger_status: {
    state: 'coding',
    label: '正在写代码',
    app_name: 'VS Code',
    note: '今天也在认真记录生活与技术。',
    updated_at: '',
  },
  comment_enabled: true,
  comment_need_audit: true,
  posts_per_page: 10,
})

const loaded = ref(false)

export function usePublicSite() {
  async function loadSiteInfo(force = false) {
    if (loaded.value && !force) return siteInfo.value
    try {
      siteInfo.value = await getPublicSiteInfoApi()
      loaded.value = true
    } catch {
      // keep fallback defaults
    }
    return siteInfo.value
  }

  async function refreshStatus() {
    try {
      siteInfo.value.blogger_status = await getPublicStatusApi()
    } catch {
      // ignore
    }
  }

  return {
    siteInfo,
    loadSiteInfo,
    refreshStatus,
  }
}
