<template>
  <div class="page-card">
    <div class="upload-box">
      <el-upload
        drag
        multiple
        :show-file-list="false"
        :http-request="handleUpload"
        accept=".jpg,.jpeg,.png,.webp,.gif"
      >
        <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
        <div class="el-upload__text">拖拽图片到此处，或 <em>点击上传</em></div>
        <template #tip>
          <div class="el-upload__tip">支持 jpg / jpeg / png / webp / gif，单张不超过 5MB</div>
        </template>
      </el-upload>
    </div>

    <div v-loading="loading" class="media-grid">
      <div v-for="item in items" :key="item.id" class="media-card">
        <el-image
          :src="item.url"
          :preview-src-list="[item.url]"
          fit="cover"
          class="media-thumb"
        />
        <div class="media-info">
          <div class="media-name" :title="item.original_name">{{ item.original_name }}</div>
          <div class="media-meta">
            <span>{{ formatFileSize(item.size) }}</span>
            <span>{{ formatDateTime(item.created_at, 'MM-DD HH:mm') }}</span>
          </div>
          <div class="media-actions">
            <el-button size="small" text type="primary" @click="copyText(`![${item.original_name}](${item.url})`)">
              复制 MD
            </el-button>
            <el-button size="small" text @click="copyText(item.url)">复制 URL</el-button>
            <el-button size="small" text type="danger" @click="removeMedia(item)">删除</el-button>
          </div>
        </div>
      </div>
    </div>

    <el-empty v-if="!loading && items.length === 0" description="暂无上传图片" />

    <div class="pagination-wrap">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        @current-change="fetchMedia"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { AxiosError } from 'axios'
import { ElMessage, ElMessageBox, type UploadRequestOptions } from 'element-plus'
import {
  deleteMediaApi,
  listMediaApi,
  uploadMediaApi,
  type MediaItem,
} from '@/api/mediaAndSetting'
import { formatDateTime, formatFileSize } from '@/utils/format'

const loading = ref(false)
const items = ref<MediaItem[]>([])
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)

async function fetchMedia() {
  loading.value = true
  try {
    const res = await listMediaApi(page.value, pageSize.value)
    items.value = res.items
    total.value = res.total
  } finally {
    loading.value = false
  }
}

onMounted(fetchMedia)

async function handleUpload(options: UploadRequestOptions) {
  await uploadMediaApi(options.file as File)
  ElMessage.success('上传成功')
  page.value = 1
  fetchMedia()
}

async function copyText(text: string) {
  await navigator.clipboard.writeText(text)
  ElMessage.success('已复制到剪贴板')
}

async function removeMedia(item: MediaItem) {
  await ElMessageBox.confirm(`确认删除图片「${item.original_name}」吗？`, '删除确认', { type: 'warning' })
  try {
    await deleteMediaApi(item.id, false)
    ElMessage.success('图片已删除')
    fetchMedia()
  } catch (err) {
    const axiosErr = err as AxiosError<{ message?: string; data?: { ref_count?: number } }>
    const refCount = axiosErr.response?.data?.data?.ref_count
    if (refCount && refCount > 0) {
      await ElMessageBox.confirm(
        `该图片正被 ${refCount} 篇文章引用，确认仍要强制删除吗？`,
        '引用警告',
        { type: 'warning' }
      )
      await deleteMediaApi(item.id, true)
      ElMessage.success('已强制删除图片')
      fetchMedia()
    }
  }
}
</script>

<style scoped>
.upload-box {
  margin-bottom: 20px;
}

.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 16px;
}

.media-card {
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow: hidden;
  background: #ffffff;
}

.media-thumb {
  width: 100%;
  height: 150px;
  display: block;
}

.media-info {
  padding: 10px 12px;
}

.media-name {
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.media-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-secondary);
  margin: 6px 0 8px;
}

.media-actions {
  display: flex;
  justify-content: space-between;
}
</style>
