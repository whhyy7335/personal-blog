<template>
  <div class="page-card">
    <div class="page-toolbar">
      <div class="toolbar-left">
        <el-button type="primary" @click="openCreate">新建分类</el-button>
      </div>
    </div>

    <el-table v-loading="loading" :data="categories" stripe>
      <el-table-column prop="sort_order" label="排序" width="80" />
      <el-table-column prop="name" label="分类名称" min-width="150" />
      <el-table-column prop="slug" label="Slug" min-width="150" />
      <el-table-column prop="description" label="描述" min-width="200" show-overflow-tooltip />
      <el-table-column prop="article_count" label="文章数" width="90" />
      <el-table-column label="更新时间" width="170">
        <template #default="{ row }">{{ formatDateTime(row.updated_at) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button size="small" type="primary" text @click="openEdit(row)">编辑</el-button>
          <el-button
            size="small"
            type="danger"
            text
            :disabled="row.slug === 'uncategorized'"
            @click="openDelete(row)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑分类' : '新建分类'" width="460px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="84px">
        <el-form-item label="分类名称" prop="name">
          <el-input v-model="form.name" placeholder="例如：后端开发" @blur="autoFillSlug" />
        </el-form-item>
        <el-form-item label="Slug" prop="slug">
          <el-input
            v-model="form.slug"
            :disabled="editingSlug === 'uncategorized'"
            placeholder="例如：backend-dev"
          />
        </el-form-item>
        <el-form-item label="排序权重" prop="sort_order">
          <el-input-number v-model="form.sort_order" :min="0" :max="9999" />
        </el-form-item>
        <el-form-item label="描述" prop="description">
          <el-input v-model="form.description" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="deleteDialogVisible" title="删除分类确认" width="440px">
      <p>
        确定要删除分类「<strong>{{ deletingCategory?.name }}</strong>」吗？
      </p>
      <el-checkbox v-model="reassignToDefault">
        若该分类下仍有文章，自动将关联文章迁移至默认分类「未分类」
      </el-checkbox>
      <template #footer>
        <el-button @click="deleteDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="deleting" @click="confirmDelete">确认删除</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  createCategoryApi,
  deleteCategoryApi,
  listCategoriesApi,
  updateCategoryApi,
  type CategoryItem,
} from '@/api/taxonomy'
import { formatDateTime, slugifyText } from '@/utils/format'

const loading = ref(false)
const submitting = ref(false)
const deleting = ref(false)
const categories = ref<CategoryItem[]>([])

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const editingSlug = ref('')
const formRef = ref<FormInstance>()
const form = reactive({
  name: '',
  slug: '',
  description: '',
  sort_order: 0,
})

const rules: FormRules = {
  name: [{ required: true, message: '请输入分类名称', trigger: 'blur' }],
  slug: [
    { required: true, message: '请输入 Slug', trigger: 'blur' },
    { pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, message: '仅允许小写字母、数字和连字符', trigger: 'blur' },
  ],
}

const deleteDialogVisible = ref(false)
const deletingCategory = ref<CategoryItem | null>(null)
const reassignToDefault = ref(false)

async function fetchCategories() {
  loading.value = true
  try {
    categories.value = await listCategoriesApi()
  } finally {
    loading.value = false
  }
}

onMounted(fetchCategories)

function autoFillSlug() {
  if (!form.slug && form.name) {
    form.slug = slugifyText(form.name)
  }
}

function openCreate() {
  editingId.value = null
  editingSlug.value = ''
  form.name = ''
  form.slug = ''
  form.description = ''
  form.sort_order = 0
  dialogVisible.value = true
}

function openEdit(row: CategoryItem) {
  editingId.value = row.id
  editingSlug.value = row.slug
  form.name = row.name
  form.slug = row.slug
  form.description = row.description || ''
  form.sort_order = row.sort_order
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    if (editingId.value) {
      await updateCategoryApi(editingId.value, { ...form })
      ElMessage.success('分类已更新')
    } else {
      await createCategoryApi({ ...form })
      ElMessage.success('分类已创建')
    }
    dialogVisible.value = false
    fetchCategories()
  } finally {
    submitting.value = false
  }
}

function openDelete(row: CategoryItem) {
  deletingCategory.value = row
  reassignToDefault.value = row.article_count > 0
  deleteDialogVisible.value = true
}

async function confirmDelete() {
  if (!deletingCategory.value) return
  deleting.value = true
  try {
    await deleteCategoryApi(deletingCategory.value.id, reassignToDefault.value)
    ElMessage.success('分类已删除')
    deleteDialogVisible.value = false
    fetchCategories()
  } finally {
    deleting.value = false
  }
}
</script>
