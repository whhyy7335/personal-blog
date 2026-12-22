<template>
  <div v-loading="loading" class="page-card">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="站点基本配置" name="site">
        <el-form label-width="120px" style="max-width: 680px">
          <el-form-item label="站点标题">
            <el-input v-model="form.site_title" />
          </el-form-item>
          <el-form-item label="站点副标题">
            <el-input v-model="form.site_subtitle" />
          </el-form-item>
          <el-form-item label="SEO 描述">
            <el-input v-model="form.site_description" type="textarea" :rows="3" />
          </el-form-item>
          <el-form-item label="站点 Logo">
            <div class="url-pick-row">
              <el-input v-model="form.site_logo" placeholder="/uploads/..." />
              <el-button @click="openPicker('site_logo')">选择图片</el-button>
            </div>
          </el-form-item>
          <el-form-item label="Favicon">
            <div class="url-pick-row">
              <el-input v-model="form.site_favicon" placeholder="/uploads/..." />
              <el-button @click="openPicker('site_favicon')">选择图片</el-button>
            </div>
          </el-form-item>
          <el-form-item label="页脚版权">
            <el-input v-model="form.footer_copyright" />
          </el-form-item>
          <el-form-item label="ICP 备案号">
            <el-input v-model="form.icp_number" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="saving" @click="saveSettings">保存配置</el-button>
          </el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="博主个人名片" name="blogger">
        <el-form label-width="120px" style="max-width: 680px">
          <el-form-item label="博主昵称">
            <el-input v-model="form.blogger_nickname" />
          </el-form-item>
          <el-form-item label="博主头像">
            <div class="url-pick-row">
              <el-input v-model="form.blogger_avatar" placeholder="/uploads/..." />
              <el-button @click="openPicker('blogger_avatar')">选择图片</el-button>
            </div>
          </el-form-item>
          <el-form-item label="个人简介">
            <el-input v-model="form.blogger_bio" type="textarea" :rows="3" />
          </el-form-item>
          <el-form-item label="GitHub">
            <el-input v-model="form.social_links.github" placeholder="https://github.com/..." />
          </el-form-item>
          <el-form-item label="X (Twitter)">
            <el-input v-model="form.social_links.twitter" placeholder="https://x.com/..." />
          </el-form-item>
          <el-form-item label="Reddit">
            <el-input v-model="form.social_links.reddit" placeholder="https://www.reddit.com/user/..." />
          </el-form-item>
          <el-form-item label="联系邮箱">
            <el-input v-model="form.social_links.email" />
          </el-form-item>
          <el-form-item label="个人主页">
            <el-input v-model="form.social_links.website" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="saving" @click="saveSettings">保存名片</el-button>
          </el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="互动与展示策略" name="policy">
        <el-form label-width="150px" style="max-width: 560px">
          <el-form-item label="全站开启评论">
            <el-switch v-model="form.comment_enabled" />
          </el-form-item>
          <el-form-item label="评论先审后发">
            <el-switch v-model="form.comment_need_audit" />
          </el-form-item>
          <el-form-item label="前台每页文章数">
            <el-input-number v-model="form.posts_per_page" :min="1" :max="50" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="saving" @click="saveSettings">保存策略</el-button>
          </el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="数据备份与导出" name="backup">
        <div class="backup-section">
          <div class="backup-card">
            <h4>SQLite 数据库在线快照备份</h4>
            <p>调用 SQLite 原生 Online Backup API 生成 WAL 模式一致性快照（.db 文件），可直接用于异地容灾恢复。</p>
            <el-button type="primary" :loading="downloadingDb" @click="downloadDb">
              下载 SQLite 数据库快照
            </el-button>
          </div>

          <div class="backup-card">
            <h4>Markdown 文章批量导出</h4>
            <p>将全部非彻底删除的文章（含标准 YAML Frontmatter 元数据）打包为 .zip 文件下载，方便离线归档与迁移。</p>
            <el-button type="success" :loading="downloadingMd" @click="downloadMarkdown">
              导出 Markdown 压缩包 (.zip)
            </el-button>
          </div>

          <div class="backup-card">
            <h4>GitHub 文件同步与自动重新部署</h4>
            <p>更改此刻状态或发布文章时，自动更新仓库中的 <code>siteData.json</code> 并触发 GitHub Actions 重新部署整站。</p>
            <el-button type="warning" @click="githubSyncState.dialogVisible = true">
              打开 GitHub 部署配置与状态
            </el-button>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>

    <MediaPicker v-model="pickerVisible" @select="handlePickImage" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  downloadDbBackupApi,
  downloadMarkdownBackupApi,
  getSettingsApi,
  updateSettingsApi,
  type SiteSettings,
} from '@/api/mediaAndSetting'
import MediaPicker from '@/components/MediaPicker.vue'
import { usePublicSite } from '@/composables/usePublicSite'
import { githubSyncState } from '@/utils/githubSync'

const { loadSiteInfo } = usePublicSite()

const activeTab = ref('site')
const loading = ref(false)
const saving = ref(false)
const downloadingDb = ref(false)
const downloadingMd = ref(false)

const pickerVisible = ref(false)
const pickerTarget = ref<'site_logo' | 'site_favicon' | 'blogger_avatar'>('site_logo')

const form = ref<SiteSettings>({
  site_title: '',
  site_subtitle: '',
  site_description: '',
  site_logo: '',
  site_favicon: '',
  footer_copyright: '',
  icp_number: '',
  blogger_nickname: '',
  blogger_avatar: '',
  blogger_bio: '',
  social_links: {
    github: '',
    email: '',
    twitter: '',
    reddit: '',
    website: '',
  },
  blogger_status: {
    state: 'coding',
    label: '正在写代码',
    app_name: 'VS Code',
    note: '',
  },
  comment_enabled: true,
  comment_need_audit: true,
  posts_per_page: 10,
})

async function fetchSettings() {
  loading.value = true
  try {
    form.value = await getSettingsApi()
  } finally {
    loading.value = false
  }
}

onMounted(fetchSettings)

function openPicker(target: 'site_logo' | 'site_favicon' | 'blogger_avatar') {
  pickerTarget.value = target
  pickerVisible.value = true
}

function handlePickImage(url: string) {
  form.value[pickerTarget.value] = url
}

async function saveSettings() {
  saving.value = true
  try {
    const payload = JSON.parse(JSON.stringify(form.value)) as SiteSettings
    form.value = await updateSettingsApi(payload)
    await loadSiteInfo(true)
    ElMessage.success('系统设置已保存')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '保存系统设置失败')
  } finally {
    saving.value = false
  }
}

async function downloadDb() {
  downloadingDb.value = true
  try {
    await downloadDbBackupApi()
    ElMessage.success('数据库备份下载已开始')
  } finally {
    downloadingDb.value = false
  }
}

async function downloadMarkdown() {
  downloadingMd.value = true
  try {
    await downloadMarkdownBackupApi()
    ElMessage.success('Markdown 压缩包导出已开始')
  } finally {
    downloadingMd.value = false
  }
}
</script>

<style scoped>
.url-pick-row {
  display: flex;
  gap: 8px;
  width: 100%;
}

.backup-section {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  margin-top: 8px;
}

.backup-card {
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 20px;
}

.backup-card h4 {
  margin: 0 0 8px;
  font-size: 15px;
}

.backup-card p {
  margin: 0 0 16px;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.6;
}
</style>
