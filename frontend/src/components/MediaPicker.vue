<template>
  <el-dialog
    :model-value="modelValue"
    title="从媒体库选择图片"
    width="760px"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <div class="picker-toolbar">
      <el-upload
        :show-file-list="false"
        :http-request="handleUpload"
        accept=".jpg,.jpeg,.png,.webp,.gif"
      >
        <el-button type="primary" :loading="uploading">上传新图片</el-button>
      </el-upload>
      <span class="hint">支持 jpg / jpeg / png / webp / gif，单张不超过 5MB</span>
    </div>

    <div v-loading="loading" class="picker-grid">
      <div
        v-for="item in items"
        :key="item.id"
        class="picker-item"
        @click="selectImage(item.url)"
      >
        <el-image :src="item.url" fit="cover" class="picker-thumb" />
        <div class="picker-name" :title="item.original_name">{{ item.original_name }}</div>
      </div>
      <el-empty v-if="!loading && items.length === 0" description="暂无媒体图片" class="picker-empty" />
    </div>

    <div class="pagination-wrap">
      <el-pagination
        v-model:current-page="page"
        :page-size="12"
        :total="total"
        layout="prev, pager, next"
        @current-change="fetchMedia"
      />
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { ElMessage, type UploadRequestOptions } from 'element-plus'
import { listMediaApi, uploadMediaApi, type MediaItem } from '@/api/mediaAndSetting'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'select', url: string): void
}>()

const loading = ref(false)
const uploading = ref(false)
const items = ref<MediaItem[]>([])
const page = ref(1)
const total = ref(0)

async function fetchMedia() {
  loading.value = true
  try {
    const res = await listMediaApi(page.value, 12)
    items.value = res.items
    total.value = res.total
  } finally {
    loading.value = false
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      page.value = 1
      fetchMedia()
    }
  }
)

async function handleUpload(options: UploadRequestOptions) {
  uploading.value = true
  try {
    const uploaded = await uploadMediaApi(options.file as File)
    ElMessage.success('上传成功')
    emit('select', uploaded.url)
    emit('update:modelValue', false)
  } finally {
    uploading.value = false
  }
}

function selectImage(url: string) {
  emit('select', url)
  emit('update:modelValue', false)
}
</script>

<style scoped>
.picker-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.hint {
  font-size: 12px;
  color: var(--text-secondary);
}

.picker-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  min-height: 220px;
}

.picker-item {
  border: 1px solid var(--border-color);
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.15s, transform 0.15s;
}

.picker-item:hover {
  border-color: #409eff;
  transform: translateY(-2px);
}

.picker-thumb {
  width: 100%;
  height: 110px;
  display: block;
}

.picker-name {
  padding: 6px 8px;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.picker-empty {
  grid-column: span 4;
}
</style>
