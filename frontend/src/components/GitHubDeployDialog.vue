<template>
  <el-dialog
    v-model="githubSyncState.dialogVisible"
    title="GitHub 自动更新文件与重新部署"
    width="560px"
    destroy-on-close
    @open="onOpen"
  >
    <template v-if="isStaticDemoMode">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        style="margin-bottom: 16px"
        title="工作原理：更改状态或发布/修改文章时，自动通过 GitHub API 更新仓库内的 siteData.json，触发 GitHub Actions 重新打包并部署整站。"
      />

      <el-form label-width="110px" size="default">
        <el-form-item label="GitHub Token">
          <el-input
            v-model="form.token"
            type="password"
            show-password
            clearable
            placeholder="github_pat_... 或 ghp_...（仅保存在当前浏览器本地）"
          />
          <div class="help-tip">
            Token 仅存储在你的浏览器 <code>localStorage</code>，绝不会写入仓库。
            <a
              href="https://github.com/settings/personal-access-tokens/new"
              target="_blank"
              rel="noopener noreferrer"
            >
              前往生成 Fine-grained Token ↗
            </a>
            （仓库选 <code>whhyy7335/personal-blog</code>，权限勾选 <code>Contents: Read and write</code>）
          </div>
        </el-form-item>

        <el-form-item label="目标仓库">
          <div class="repo-row">
            <el-input v-model="form.owner" placeholder="Owner" />
            <span>/</span>
            <el-input v-model="form.repo" placeholder="Repo" />
            <el-input v-model="form.branch" placeholder="分支" style="width: 110px" />
          </div>
        </el-form-item>

        <el-form-item label="数据文件路径">
          <el-input v-model="form.filePath" />
        </el-form-item>

        <el-form-item label="自动触发部署">
          <el-switch v-model="form.autoDeploy" />
          <span style="margin-left: 10px; font-size: 12px; color: var(--text-secondary)">
            开启后，更改此刻状态或发文章会自动提交文件并重新部署
          </span>
        </el-form-item>
      </el-form>

      <div v-if="githubSyncState.status !== 'idle' || githubSyncState.lastCommitSha" class="status-box">
        <div>
          <strong>同步状态：</strong>
          <el-tag :type="tagType" size="small">{{ statusText }}</el-tag>
        </div>
        <div v-if="githubSyncState.message" class="status-line">{{ githubSyncState.message }}</div>
        <div v-if="githubSyncState.lastError" class="status-line error-text">
          {{ githubSyncState.lastError }}
        </div>
        <div class="status-links">
          <a
            v-if="githubSyncState.lastCommitUrl"
            :href="githubSyncState.lastCommitUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            最新提交 ({{ githubSyncState.lastCommitSha }}) ↗
          </a>
          <a :href="githubSyncState.workflowUrl" target="_blank" rel="noopener noreferrer">
            查看 GitHub Actions 部署进度 ↗
          </a>
        </div>
      </div>
    </template>

    <template v-else>
      <el-alert
        type="success"
        :closable="false"
        show-icon
        style="margin-bottom: 16px"
        title="当前为本地全栈模式：更改状态或发布/修改文章时，后端会自动将 SQLite 最新内容写入 frontend/src/data/siteData.json 并执行 git commit & push，触发 GitHub Pages 重新部署。"
      />

      <div v-loading="loadingLocal" class="status-box">
        <div>
          <strong>本地 Git 自动推送：</strong>
          <el-tag :type="localStatus?.auto_git_deploy ? 'success' : 'info'" size="small">
            {{ localStatus?.auto_git_deploy ? '已开启' : '未开启' }}
          </el-tag>
          <el-tag
            v-if="localStatus"
            :type="localStatus.state === 'error' ? 'danger' : localStatus.state === 'syncing' ? 'warning' : 'success'"
            size="small"
            style="margin-left: 8px"
          >
            {{ localStatus.state }}
          </el-tag>
        </div>
        <div v-if="localStatus?.last_message" class="status-line">
          最近记录：{{ localStatus.last_message }}
          <span v-if="localStatus.last_commit">({{ localStatus.last_commit }})</span>
        </div>
        <div v-if="localStatus?.last_error" class="status-line error-text">
          错误：{{ localStatus.last_error }}
        </div>
        <div class="status-links">
          <a
            :href="localStatus?.actions_url || 'https://github.com/whhyy7335/personal-blog/actions'"
            target="_blank"
            rel="noopener noreferrer"
          >
            查看 GitHub Actions 部署进度 ↗
          </a>
        </div>
      </div>
    </template>

    <template #footer>
      <el-button @click="githubSyncState.dialogVisible = false">关闭</el-button>
      <el-button v-if="isStaticDemoMode" @click="saveConfigOnly">保存配置</el-button>
      <el-button type="primary" :loading="deployingNow" @click="saveAndDeployNow">
        立即更新文件并重新部署
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getGitDeployStatusApi,
  triggerGitDeployApi,
  type GitDeployStatus,
} from '@/api/mediaAndSetting'
import { getPortableSiteDataSnapshot } from '@/data/staticDemo'
import {
  getGitHubSyncConfig,
  githubSyncState,
  isStaticDemoMode,
  pushSnapshotToGitHub,
  refreshWorkflowRunStatus,
  saveGitHubSyncConfig,
} from '@/utils/githubSync'

const form = reactive(getGitHubSyncConfig())
const deployingNow = ref(false)
const loadingLocal = ref(false)
const localStatus = ref<GitDeployStatus | null>(null)

const tagType = computed(() => {
  if (githubSyncState.status === 'error') return 'danger'
  if (githubSyncState.status === 'committing' || githubSyncState.status === 'deploying') return 'warning'
  if (githubSyncState.status === 'success') return 'success'
  return 'info'
})

const statusText = computed(() => {
  switch (githubSyncState.status) {
    case 'committing':
      return '正在更新仓库文件...'
    case 'deploying':
      return `GitHub Actions 部署中 (${githubSyncState.workflowStatus || 'queued'})`
    case 'success':
      return '已部署生效'
    case 'error':
      return '同步失败'
    default:
      return '就绪'
  }
})

async function onOpen() {
  if (isStaticDemoMode) {
    Object.assign(form, getGitHubSyncConfig())
    await refreshWorkflowRunStatus()
  } else {
    loadingLocal.value = true
    try {
      localStatus.value = await getGitDeployStatusApi()
    } finally {
      loadingLocal.value = false
    }
  }
}

function saveConfigOnly() {
  saveGitHubSyncConfig(form)
  ElMessage.success('GitHub 自动部署配置已保存')
}

async function saveAndDeployNow() {
  deployingNow.value = true
  try {
    if (isStaticDemoMode) {
      saveGitHubSyncConfig(form)
      await pushSnapshotToGitHub(
        getPortableSiteDataSnapshot(),
        'chore(content): 手动更新站点数据文件并重新部署',
        { promptIfMissingToken: true }
      )
    } else {
      localStatus.value = await triggerGitDeployApi()
      ElMessage.success('已触发本地文件导出并推送到 GitHub 重新部署')
    }
  } finally {
    deployingNow.value = false
  }
}
</script>

<style scoped>
.help-tip {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.help-tip a {
  color: #2563eb;
  text-decoration: none;
}

.repo-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.status-box {
  margin-top: 12px;
  padding: 12px 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 13px;
}

.status-line {
  margin-top: 6px;
  color: #475569;
}

.error-text {
  color: #dc2626;
}

.status-links {
  margin-top: 8px;
  display: flex;
  gap: 16px;
}

.status-links a {
  color: #2563eb;
  text-decoration: none;
  font-size: 12px;
}
</style>
