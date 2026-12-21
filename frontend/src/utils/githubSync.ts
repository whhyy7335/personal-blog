import { reactive } from 'vue'
import { ElMessage } from 'element-plus'

export interface GitHubSyncConfig {
  token: string
  owner: string
  repo: string
  branch: string
  filePath: string
  autoDeploy: boolean
}

export type SyncLifecycle = 'idle' | 'committing' | 'deploying' | 'success' | 'error'

const CONFIG_KEY = 'personal_blog_github_sync_v1'

const DEFAULT_CONFIG: GitHubSyncConfig = {
  token: '',
  owner: 'whhyy7335',
  repo: 'personal-blog',
  branch: 'main',
  filePath: 'frontend/src/data/siteData.json',
  autoDeploy: true,
}

export const isStaticDemoMode = import.meta.env.VITE_STATIC_DEMO === 'true'

export function getGitHubSyncConfig(): GitHubSyncConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GitHubSyncConfig>
      return {
        token: (parsed.token || '').trim(),
        owner: (parsed.owner || DEFAULT_CONFIG.owner).trim(),
        repo: (parsed.repo || DEFAULT_CONFIG.repo).trim(),
        branch: (parsed.branch || DEFAULT_CONFIG.branch).trim(),
        filePath: (parsed.filePath || DEFAULT_CONFIG.filePath).trim(),
        autoDeploy: parsed.autoDeploy ?? true,
      }
    }
  } catch {
    // ignore storage read error
  }
  return { ...DEFAULT_CONFIG }
}

export function saveGitHubSyncConfig(cfg: Partial<GitHubSyncConfig>): GitHubSyncConfig {
  const merged: GitHubSyncConfig = {
    ...getGitHubSyncConfig(),
    ...cfg,
  }
  merged.token = merged.token.trim()
  merged.owner = merged.owner.trim() || DEFAULT_CONFIG.owner
  merged.repo = merged.repo.trim() || DEFAULT_CONFIG.repo
  merged.branch = merged.branch.trim() || DEFAULT_CONFIG.branch
  merged.filePath = merged.filePath.trim() || DEFAULT_CONFIG.filePath
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(merged))
  } catch {
    // ignore storage quota error
  }
  githubSyncState.hasToken = Boolean(merged.token)
  githubSyncState.workflowUrl = `https://github.com/${merged.owner}/${merged.repo}/actions`
  return merged
}

export const githubSyncState = reactive({
  hasToken: Boolean(getGitHubSyncConfig().token),
  status: 'idle' as SyncLifecycle,
  message: '',
  lastCommitSha: '',
  lastCommitUrl: '',
  lastSyncedAt: '',
  lastError: '',
  workflowStatus: '',
  workflowConclusion: '',
  workflowUrl: `https://github.com/${getGitHubSyncConfig().owner}/${getGitHubSyncConfig().repo}/actions`,
  dialogVisible: false,
})

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary)
}

function githubHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  }
}

let syncQueue: Promise<boolean> = Promise.resolve(true)
let pollTimer: number | null = null

async function fetchCurrentFileSha(cfg: GitHubSyncConfig): Promise<string | undefined> {
  const encodedPath = cfg.filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(cfg.branch)}&_t=${Date.now()}`
  const res = await fetch(url, {
    method: 'GET',
    headers: githubHeaders(cfg.token),
  })
  if (res.status === 404) {
    return undefined
  }
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { message?: string }
    throw new Error(errBody.message || `读取仓库文件失败 (HTTP ${res.status})`)
  }
  const data = (await res.json()) as { sha?: string }
  return data.sha
}

async function putFileOnce(
  cfg: GitHubSyncConfig,
  contentBase64: string,
  commitMessage: string
): Promise<{ sha: string; htmlUrl: string }> {
  const currentSha = await fetchCurrentFileSha(cfg)
  const encodedPath = cfg.filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}`

  const body: Record<string, unknown> = {
    message: commitMessage,
    content: contentBase64,
    branch: cfg.branch,
  }
  if (currentSha) {
    body.sha = currentSha
  }

  const res = await fetch(url, {
    method: 'PUT',
    headers: githubHeaders(cfg.token),
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { message?: string }
    const err = new Error(errBody.message || `推送文件失败 (HTTP ${res.status})`) as Error & {
      status?: number
    }
    err.status = res.status
    throw err
  }

  const data = (await res.json()) as {
    commit?: { sha?: string; html_url?: string }
  }
  return {
    sha: (data.commit?.sha || '').slice(0, 7),
    htmlUrl:
      data.commit?.html_url || `https://github.com/${cfg.owner}/${cfg.repo}/commits/${cfg.branch}`,
  }
}

export async function refreshWorkflowRunStatus(): Promise<void> {
  const cfg = getGitHubSyncConfig()
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  }
  if (cfg.token) {
    headers.Authorization = `Bearer ${cfg.token}`
  }
  try {
    const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/runs?branch=${encodeURIComponent(cfg.branch)}&per_page=1&_t=${Date.now()}`
    const res = await fetch(url, { headers })
    if (!res.ok) return
    const data = (await res.json()) as {
      workflow_runs?: {
        status?: string
        conclusion?: string | null
        html_url?: string
      }[]
    }
    const latest = data.workflow_runs?.[0]
    if (!latest) return
    githubSyncState.workflowStatus = latest.status || ''
    githubSyncState.workflowConclusion = latest.conclusion || ''
    if (latest.html_url) {
      githubSyncState.workflowUrl = latest.html_url
    }
  } catch {
    // ignore transient network check errors
  }
}

function startWorkflowPolling() {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer)
    pollTimer = null
  }
  let attempts = 0
  pollTimer = window.setInterval(async () => {
    attempts += 1
    await refreshWorkflowRunStatus()
    if (githubSyncState.workflowStatus === 'completed') {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer)
        pollTimer = null
      }
      if (githubSyncState.workflowConclusion === 'success') {
        githubSyncState.status = 'success'
        githubSyncState.message = 'GitHub Pages 已完成重新部署'
        ElMessage.success('GitHub Pages 重新部署已完成，全网访问已更新！')
      } else {
        githubSyncState.status = 'error'
        githubSyncState.lastError = `Actions 部署结果: ${githubSyncState.workflowConclusion || 'failed'}`
      }
    } else if (attempts >= 20 && pollTimer !== null) {
      window.clearInterval(pollTimer)
      pollTimer = null
      if (githubSyncState.status === 'deploying') {
        githubSyncState.status = 'success'
      }
    }
  }, 6000)
}

export function pushSnapshotToGitHub(
  snapshot: unknown,
  commitMessage: string,
  options: { promptIfMissingToken?: boolean } = {}
): Promise<boolean> {
  const cfg = getGitHubSyncConfig()
  if (!cfg.token) {
    if (options.promptIfMissingToken) {
      githubSyncState.dialogVisible = true
      ElMessage.warning('请先填写 GitHub Token，即可自动更新仓库文件并触发网站重新部署')
    }
    return Promise.resolve(false)
  }

  const job = async (): Promise<boolean> => {
    githubSyncState.status = 'committing'
    githubSyncState.message = commitMessage
    githubSyncState.lastError = ''

    const jsonText = JSON.stringify(snapshot, null, 2) + '\n'
    const base64 = encodeUtf8Base64(jsonText)

    try {
      let result: { sha: string; htmlUrl: string }
      try {
        result = await putFileOnce(cfg, base64, commitMessage)
      } catch (err) {
        const status = (err as { status?: number })?.status
        if (status === 409) {
          result = await putFileOnce(cfg, base64, commitMessage)
        } else {
          throw err
        }
      }

      githubSyncState.lastCommitSha = result.sha
      githubSyncState.lastCommitUrl = result.htmlUrl
      githubSyncState.lastSyncedAt = new Date().toISOString()
      githubSyncState.status = 'deploying'
      githubSyncState.message = '已提交文件，GitHub Actions 正在重新部署网站...'
      ElMessage.success('已更新 GitHub 仓库数据文件，正在触发网站重新部署（约 40~60 秒生效）')
      startWorkflowPolling()
      return true
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GitHub 文件推送失败'
      githubSyncState.status = 'error'
      githubSyncState.lastError = msg
      ElMessage.error(`GitHub 自动部署推送失败：${msg}`)
      return false
    }
  }

  const queued = syncQueue.then(job, job)
  syncQueue = queued.catch(() => false)
  return queued
}
