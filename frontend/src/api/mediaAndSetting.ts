import request, { downloadBlob, PageResult } from '@/utils/request'
import {
  getPortableSiteDataSnapshot,
  staticDeleteMedia,
  staticDownloadDbBackup,
  staticDownloadMarkdownBackup,
  staticGetSettings,
  staticListMedia,
  staticUpdateBloggerStatus,
  staticUpdateSettings,
  staticUploadMedia,
} from '@/data/staticDemo'
import { githubSyncState, pushSnapshotToGitHub } from '@/utils/githubSync'

const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true'

export type BloggerState = 'online' | 'coding' | 'music' | 'gaming' | 'sleeping' | 'away'

export interface BloggerStatus {
  state: BloggerState
  label: string
  app_name: string
  note: string
  updated_at?: string
}

export interface MediaItem {
  id: number
  uploader_id: number
  original_name: string
  filename: string
  file_path: string
  url: string
  mime_type: string
  size: number
  created_at: string
}

export interface SiteSettings {
  site_title: string
  site_subtitle: string
  site_description: string
  site_logo: string
  site_favicon: string
  footer_copyright: string
  icp_number: string
  blogger_nickname: string
  blogger_avatar: string
  blogger_bio: string
  social_links: {
    github: string
    email: string
    twitter: string
    reddit: string
    website: string
  }
  blogger_status: BloggerStatus
  comment_enabled: boolean
  comment_need_audit: boolean
  posts_per_page: number
}

export function listMediaApi(page = 1, page_size = 20) {
  if (isStaticDemo) return staticListMedia(page, page_size)
  return request.get<never, PageResult<MediaItem>>('/admin/media', { params: { page, page_size } })
}

export function uploadMediaApi(file: File) {
  if (isStaticDemo) return staticUploadMedia(file)
  const form = new FormData()
  form.append('file', file)
  return request.post<never, MediaItem>('/admin/media/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export function deleteMediaApi(id: number, force = false) {
  if (isStaticDemo) return staticDeleteMedia(id, force)
  return request.delete<never, null>(`/admin/media/${id}`, { params: { force } })
}

export function getSettingsApi() {
  if (isStaticDemo) return staticGetSettings()
  return request.get<never, SiteSettings>('/admin/settings')
}

export function updateSettingsApi(data: SiteSettings) {
  if (isStaticDemo) return staticUpdateSettings(data)
  return request.put<never, SiteSettings>('/admin/settings', data)
}

export function updateBloggerStatusApi(data: BloggerStatus) {
  if (isStaticDemo) return staticUpdateBloggerStatus(data)
  return request.put<never, BloggerStatus>('/admin/settings/status', data)
}

export function downloadDbBackupApi() {
  if (isStaticDemo) return staticDownloadDbBackup()
  return downloadBlob('/admin/backup/database', 'blog_backup.db')
}

export interface GitDeployStatus {
  state: 'idle' | 'syncing' | 'success' | 'error'
  auto_git_deploy: boolean
  file_path: string
  last_message: string
  last_commit: string | null
  last_synced_at: string | null
  last_error: string | null
  repo_url: string
  actions_url: string
}

export function downloadMarkdownBackupApi() {
  if (isStaticDemo) return staticDownloadMarkdownBackup()
  return downloadBlob('/admin/backup/markdown', 'blog_markdown_export.zip')
}

export async function getGitDeployStatusApi(): Promise<GitDeployStatus> {
  if (isStaticDemo) {
    const mappedState =
      githubSyncState.status === 'committing' || githubSyncState.status === 'deploying'
        ? 'syncing'
        : githubSyncState.status
    return {
      state: mappedState,
      auto_git_deploy: githubSyncState.hasToken,
      file_path: 'frontend/src/data/siteData.json',
      last_message: githubSyncState.message,
      last_commit: githubSyncState.lastCommitSha || null,
      last_synced_at: githubSyncState.lastSyncedAt || null,
      last_error: githubSyncState.lastError || null,
      repo_url: 'https://github.com/whhyy7335/personal-blog',
      actions_url: githubSyncState.workflowUrl,
    }
  }
  return request.get<never, GitDeployStatus>('/admin/settings/deploy-status')
}

export async function triggerGitDeployApi(): Promise<GitDeployStatus> {
  if (isStaticDemo) {
    await pushSnapshotToGitHub(
      getPortableSiteDataSnapshot(),
      'chore(content): 手动更新站点数据文件并重新部署',
      { promptIfMissingToken: true }
    )
    return getGitDeployStatusApi()
  }
  return request.post<never, GitDeployStatus>('/admin/settings/deploy-github')
}
