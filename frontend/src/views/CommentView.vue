<template>
  <div class="page-card">
    <el-tabs v-model="activeStatus" @tab-change="onTabChange">
      <el-tab-pane label="全部评论" name="" />
      <el-tab-pane label="待审核" name="pending" />
      <el-tab-pane label="已通过" name="approved" />
      <el-tab-pane label="已拒绝" name="rejected" />
      <el-tab-pane label="垃圾评论" name="spam" />
      <el-tab-pane v-if="isCloudCommentEnabled" label="注册用户与邮箱" name="users" />
    </el-tabs>

    <template v-if="activeStatus === 'users'">
      <div class="page-toolbar">
        <div class="toolbar-left">
          <el-input
            v-model="userKeyword"
            placeholder="搜索用户名或邮箱"
            clearable
            style="width: 240px"
            @keyup.enter="searchUsersReset"
            @clear="searchUsersReset"
          />
          <el-button @click="searchUsersReset">搜索</el-button>
        </div>
        <div class="sub-text">以下邮箱仅管理员后台可见，评论区不会公开显示</div>
      </div>

      <el-table v-loading="loadingUsers" :data="registeredUsers" stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="username" label="用户名" min-width="140" />
        <el-table-column prop="email" label="联系邮箱（私密）" min-width="220" />
        <el-table-column label="个人主页" min-width="180">
          <template #default="{ row }">
            <a v-if="row.website" :href="row.website" target="_blank" rel="noopener noreferrer">
              {{ row.website }}
            </a>
            <span v-else class="sub-text">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="comment_count" label="评论数" width="90" />
        <el-table-column label="注册时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="userPage"
          v-model:page-size="userPageSize"
          :total="userTotal"
          layout="total, prev, pager, next"
          @current-change="fetchUsers"
        />
      </div>
    </template>

    <template v-else>

    <div class="page-toolbar">
      <div class="toolbar-left">
        <el-input
          v-model="keyword"
          placeholder="搜索评论内容或昵称"
          clearable
          style="width: 240px"
          @keyup.enter="searchResetPage"
          @clear="searchResetPage"
        />
        <el-button @click="searchResetPage">搜索</el-button>
      </div>
      <div v-if="selectedIds.length > 0" class="toolbar-right">
        <el-button size="small" type="success" @click="batchModerate('approved')">批量通过</el-button>
        <el-button size="small" type="warning" @click="batchModerate('rejected')">批量拒绝</el-button>
        <el-button size="small" type="danger" @click="batchModerate('spam')">标为垃圾</el-button>
      </div>
    </div>

    <el-table v-loading="loading" :data="items" stripe @selection-change="onSelectionChange">
      <el-table-column type="selection" width="46" />
      <el-table-column label="评论者" width="160">
        <template #default="{ row }">
          <div class="author-cell">
            <span>{{ row.author_name }}</span>
            <el-tag v-if="row.is_admin" size="small" type="primary">博主</el-tag>
          </div>
          <div class="sub-text">{{ row.author_email }}</div>
        </template>
      </el-table-column>
      <el-table-column label="评论内容" min-width="260">
        <template #default="{ row }">
          <div class="comment-body">{{ row.content }}</div>
          <div class="sub-text">文章：《{{ row.article_title }}》 · IP: {{ row.ip_address || '-' }}</div>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="95">
        <template #default="{ row }">
          <el-tag :type="statusType(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="提交时间" width="165">
        <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="240" fixed="right">
        <template #default="{ row }">
          <el-button
            v-if="row.status !== 'approved'"
            size="small"
            type="success"
            text
            @click="moderate(row.id, 'approved')"
          >
            通过
          </el-button>
          <el-button
            v-if="row.status !== 'rejected'"
            size="small"
            type="warning"
            text
            @click="moderate(row.id, 'rejected')"
          >
            拒绝
          </el-button>
          <el-button size="small" type="primary" text @click="openReply(row)">回复</el-button>
          <el-button size="small" type="danger" text @click="removeComment(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="pagination-wrap">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        @current-change="fetchComments"
      />
    </div>
    </template>

    <el-dialog v-model="replyVisible" title="博主快捷回复" width="460px">
      <p class="reply-target">回复 @{{ replyingComment?.author_name }}：{{ replyingComment?.content }}</p>
      <el-input v-model="replyContent" type="textarea" :rows="4" placeholder="输入博主回复内容..." />
      <template #footer>
        <el-button @click="replyVisible = false">取消</el-button>
        <el-button type="primary" :loading="replying" @click="submitReply">发送回复</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  batchCommentStatusApi,
  deleteCommentApi,
  listCommentsApi,
  patchCommentStatusApi,
  replyCommentApi,
  type CommentItem,
  type CommentStatus,
} from '@/api/comment'
import {
  cloudListAdminUsersApi,
  isCloudCommentEnabled,
  type AdminRegisteredUser,
} from '@/api/commentCloud'
import { formatDateTime } from '@/utils/format'

const loading = ref(false)
const activeStatus = ref<CommentStatus | '' | 'users'>('')
const keyword = ref('')
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const items = ref<CommentItem[]>([])
const selectedIds = ref<number[]>([])

const loadingUsers = ref(false)
const userKeyword = ref('')
const userPage = ref(1)
const userPageSize = ref(20)
const userTotal = ref(0)
const registeredUsers = ref<AdminRegisteredUser[]>([])

const replyVisible = ref(false)
const replying = ref(false)
const replyingComment = ref<CommentItem | null>(null)
const replyContent = ref('')

function statusText(s: CommentStatus) {
  return { pending: '待审核', approved: '已通过', rejected: '已拒绝', spam: '垃圾评论' }[s]
}

function statusType(s: CommentStatus) {
  return ({ pending: 'warning', approved: 'success', rejected: 'info', spam: 'danger' } as const)[s]
}

async function fetchComments() {
  if (activeStatus.value === 'users') return
  loading.value = true
  try {
    const res = await listCommentsApi({
      page: page.value,
      page_size: pageSize.value,
      status: activeStatus.value,
      keyword: keyword.value.trim() || undefined,
    })
    items.value = res.items
    total.value = res.total
  } finally {
    loading.value = false
  }
}

async function fetchUsers() {
  if (!isCloudCommentEnabled) return
  loadingUsers.value = true
  try {
    const res = await cloudListAdminUsersApi({
      page: userPage.value,
      page_size: userPageSize.value,
      keyword: userKeyword.value.trim() || undefined,
    })
    registeredUsers.value = res.items
    userTotal.value = res.total
  } finally {
    loadingUsers.value = false
  }
}

function onTabChange() {
  if (activeStatus.value === 'users') {
    userPage.value = 1
    fetchUsers()
  } else {
    searchResetPage()
  }
}

function searchUsersReset() {
  userPage.value = 1
  fetchUsers()
}

onMounted(fetchComments)

function searchResetPage() {
  page.value = 1
  selectedIds.value = []
  fetchComments()
}

function onSelectionChange(rows: CommentItem[]) {
  selectedIds.value = rows.map((r) => r.id)
}

async function moderate(id: number, status: CommentStatus) {
  await patchCommentStatusApi(id, status)
  ElMessage.success('评论状态已更新')
  fetchComments()
}

async function batchModerate(status: CommentStatus) {
  await batchCommentStatusApi(selectedIds.value, status)
  ElMessage.success('批量审核完成')
  selectedIds.value = []
  fetchComments()
}

function openReply(row: CommentItem) {
  replyingComment.value = row
  replyContent.value = ''
  replyVisible.value = true
}

async function submitReply() {
  if (!replyingComment.value || !replyContent.value.trim()) {
    ElMessage.warning('请输入回复内容')
    return
  }
  replying.value = true
  try {
    await replyCommentApi(replyingComment.value.id, replyContent.value.trim())
    ElMessage.success('回复已发布')
    replyVisible.value = false
    fetchComments()
  } finally {
    replying.value = false
  }
}

async function removeComment(row: CommentItem) {
  await ElMessageBox.confirm('确认永久删除该条评论（含其子回复）吗？', '删除确认', { type: 'warning' })
  await deleteCommentApi(row.id)
  ElMessage.success('评论已删除')
  fetchComments()
}
</script>

<style scoped>
.author-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
}

.comment-body {
  white-space: pre-wrap;
  word-break: break-word;
}

.sub-text {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.reply-target {
  background: #f3f4f6;
  padding: 10px 12px;
  border-radius: 6px;
  font-size: 13px;
  color: #374151;
}
</style>
