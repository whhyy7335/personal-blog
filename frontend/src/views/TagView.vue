<template>
  <div class="page-card">
    <div class="page-toolbar">
      <div class="toolbar-left">
        <el-input
          v-model="keyword"
          placeholder="搜索标签名称或 Slug"
          clearable
          style="width: 240px"
          @keyup.enter="fetchTags"
          @clear="fetchTags"
        />
        <el-button @click="fetchTags">搜索</el-button>
      </div>
      <div class="toolbar-right">
        <el-button type="primary" @click="openCreate">新建标签</el-button>
      </div>
    </div>

    <el-table v-loading="loading" :data="tags" stripe>
      <el-table-column label="标签预览" min-width="150">
        <template #default="{ row }">
          <el-tag :color="row.color" effect="dark" style="border: none">{{ row.name }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="slug" label="Slug" min-width="150" />
      <el-table-column prop="color" label="色值" width="120" />
      <el-table-column prop="article_count" label="关联文章数" width="110" />
      <el-table-column label="创建时间" width="170">
        <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button size="small" type="primary" text @click="openEdit(row)">编辑</el-button>
          <el-button size="small" type="danger" text @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑标签' : '新建标签'" width="440px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="84px">
        <el-form-item label="标签名称" prop="name">
          <el-input v-model="form.name" placeholder="例如：Vue 3" @blur="autoFillSlug" />
        </el-form-item>
        <el-form-item label="Slug" prop="slug">
          <el-input v-model="form.slug" placeholder="例如：vue3" />
        </el-form-item>
        <el-form-item label="标签颜色" prop="color">
          <div style="display: flex; align-items: center; gap: 10px">
            <el-color-picker v-model="form.color" />
            <el-input v-model="form.color" style="width: 140px" />
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { createTagApi, deleteTagApi, listTagsApi, updateTagApi, type TagItem } from '@/api/taxonomy'
import { formatDateTime, slugifyText } from '@/utils/format'

const loading = ref(false)
const submitting = ref(false)
const keyword = ref('')
const tags = ref<TagItem[]>([])

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const formRef = ref<FormInstance>()
const form = reactive({
  name: '',
  slug: '',
  color: '#409EFF',
})

const rules: FormRules = {
  name: [{ required: true, message: '请输入标签名称', trigger: 'blur' }],
  slug: [
    { required: true, message: '请输入 Slug', trigger: 'blur' },
    { pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, message: '仅允许小写字母、数字和连字符', trigger: 'blur' },
  ],
  color: [{ pattern: /^#[0-9A-Fa-f]{6}$/, message: '请输入合法十六进制色值', trigger: 'blur' }],
}

async function fetchTags() {
  loading.value = true
  try {
    tags.value = await listTagsApi(keyword.value.trim() || undefined)
  } finally {
    loading.value = false
  }
}

onMounted(fetchTags)

function autoFillSlug() {
  if (!form.slug && form.name) {
    form.slug = slugifyText(form.name)
  }
}

function openCreate() {
  editingId.value = null
  form.name = ''
  form.slug = ''
  form.color = '#409EFF'
  dialogVisible.value = true
}

function openEdit(row: TagItem) {
  editingId.value = row.id
  form.name = row.name
  form.slug = row.slug
  form.color = row.color
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    if (editingId.value) {
      await updateTagApi(editingId.value, { ...form })
      ElMessage.success('标签已更新')
    } else {
      await createTagApi({ ...form })
      ElMessage.success('标签已创建')
    }
    dialogVisible.value = false
    fetchTags()
  } finally {
    submitting.value = false
  }
}

async function handleDelete(row: TagItem) {
  await ElMessageBox.confirm(`确认删除标签「${row.name}」吗？关联文章不会被删除。`, '删除确认', {
    type: 'warning',
  })
  await deleteTagApi(row.id)
  ElMessage.success('标签已删除')
  fetchTags()
}
</script>
