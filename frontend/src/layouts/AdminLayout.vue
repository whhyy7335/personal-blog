<template>
  <el-container class="admin-layout">
    <el-aside :width="collapsed ? '64px' : '220px'" class="admin-aside">
      <div class="brand" @click="router.push('/admin/dashboard')">
        <el-icon :size="22"><Reading /></el-icon>
        <span v-if="!collapsed" class="brand-title">Blog Admin</span>
      </div>

      <el-menu
        :default-active="activeMenu"
        :collapse="collapsed"
        background-color="#111827"
        text-color="#cbd5e1"
        active-text-color="#ffffff"
        router
        class="aside-menu"
      >
        <el-menu-item index="/admin/dashboard">
          <el-icon><DataAnalysis /></el-icon>
          <template #title>仪表盘</template>
        </el-menu-item>
        <el-menu-item index="/admin/articles">
          <el-icon><Document /></el-icon>
          <template #title>文章管理</template>
        </el-menu-item>
        <el-menu-item index="/admin/categories">
          <el-icon><Folder /></el-icon>
          <template #title>分类管理</template>
        </el-menu-item>
        <el-menu-item index="/admin/tags">
          <el-icon><PriceTag /></el-icon>
          <template #title>标签管理</template>
        </el-menu-item>
        <el-menu-item index="/admin/comments">
          <el-icon><ChatDotRound /></el-icon>
          <template #title>评论管理</template>
        </el-menu-item>
        <el-menu-item index="/admin/media">
          <el-icon><Picture /></el-icon>
          <template #title>媒体资源</template>
        </el-menu-item>
        <el-menu-item index="/admin/settings">
          <el-icon><Setting /></el-icon>
          <template #title>系统设置</template>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container class="main-container">
      <el-header class="admin-header">
        <div class="header-left">
          <el-button text @click="collapsed = !collapsed" class="collapse-btn">
            <el-icon :size="18">
              <Expand v-if="collapsed" />
              <Fold v-else />
            </el-icon>
          </el-button>
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/admin/dashboard' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item>{{ currentTitle }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <div class="header-right">
          <el-button
            size="small"
            :type="deployBtnType"
            plain
            @click="githubSyncState.dialogVisible = true"
          >
            <span>{{ deployBtnLabel }}</span>
          </el-button>
          <el-button size="small" @click="router.push('/')">访问博客前台</el-button>
          <el-button type="primary" size="small" @click="router.push('/admin/articles/new')">
            <el-icon><EditPen /></el-icon>
            <span>写文章</span>
          </el-button>

          <el-dropdown @command="handleCommand">
            <span class="user-dropdown">
              <el-avatar :size="30" :src="authStore.userInfo?.avatar || undefined">
                {{ displayInitial }}
              </el-avatar>
              <span class="user-name">{{ authStore.userInfo?.nickname || '管理员' }}</span>
              <el-icon><ArrowDown /></el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="password">修改密码</el-dropdown-item>
                <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="admin-main">
        <router-view />
      </el-main>
    </el-container>

    <el-dialog v-model="pwdDialogVisible" title="修改管理员密码" width="420px" destroy-on-close>
      <el-form ref="pwdFormRef" :model="pwdForm" :rules="pwdRules" label-width="92px">
        <el-form-item label="原密码" prop="old_password">
          <el-input v-model="pwdForm.old_password" type="password" show-password />
        </el-form-item>
        <el-form-item label="新密码" prop="new_password">
          <el-input v-model="pwdForm.new_password" type="password" show-password placeholder="至少 8 位且含字母与数字" />
        </el-form-item>
        <el-form-item label="确认新密码" prop="confirm_password">
          <el-input v-model="pwdForm.confirm_password" type="password" show-password />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pwdDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="pwdSubmitting" @click="submitPassword">确认修改</el-button>
      </template>
    </el-dialog>

    <GitHubDeployDialog />
  </el-container>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { changePasswordApi } from '@/api/auth'
import GitHubDeployDialog from '@/components/GitHubDeployDialog.vue'
import { useAuthStore } from '@/stores/auth'
import { githubSyncState, isStaticDemoMode } from '@/utils/githubSync'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const collapsed = ref(window.innerWidth < 992)
const pwdDialogVisible = ref(false)
const pwdSubmitting = ref(false)
const pwdFormRef = ref<FormInstance>()

const pwdForm = reactive({
  old_password: '',
  new_password: '',
  confirm_password: '',
})

const pwdRules: FormRules = {
  old_password: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  new_password: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    {
      pattern: /^(?=.*[A-Za-z])(?=.*\d).{8,}$/,
      message: '新密码至少 8 位且包含字母和数字',
      trigger: 'blur',
    },
  ],
  confirm_password: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== pwdForm.new_password) {
          callback(new Error('两次输入的新密码不一致'))
        } else {
          callback()
        }
      },
      trigger: 'blur',
    },
  ],
}

const activeMenu = computed(() => {
  if (route.path.startsWith('/admin/articles')) return '/admin/articles'
  return route.path
})

const currentTitle = computed(() => (route.meta?.title as string) || '仪表盘')

const displayInitial = computed(() => {
  const name = authStore.userInfo?.nickname || authStore.userInfo?.username || 'A'
  return name.slice(0, 1).toUpperCase()
})

const deployBtnType = computed(() => {
  if (githubSyncState.status === 'error') return 'danger'
  if (githubSyncState.status === 'committing' || githubSyncState.status === 'deploying') return 'warning'
  if (!isStaticDemoMode || githubSyncState.hasToken) return 'success'
  return 'info'
})

const deployBtnLabel = computed(() => {
  if (githubSyncState.status === 'committing') return '🔄 正在提交仓库...'
  if (githubSyncState.status === 'deploying') return '🚀 Pages 重新部署中...'
  if (githubSyncState.status === 'error') return '⚠️ GitHub 部署异常'
  if (isStaticDemoMode && !githubSyncState.hasToken) return '⚙️ 配置 GitHub 部署'
  return '🟢 GitHub 自动部署'
})

function handleResize() {
  if (window.innerWidth < 992) {
    collapsed.value = true
  }
}

onMounted(() => window.addEventListener('resize', handleResize))
onUnmounted(() => window.removeEventListener('resize', handleResize))

function handleCommand(cmd: string) {
  if (cmd === 'password') {
    pwdForm.old_password = ''
    pwdForm.new_password = ''
    pwdForm.confirm_password = ''
    pwdDialogVisible.value = true
  } else if (cmd === 'logout') {
    authStore.logout()
    ElMessage.success('已退出登录')
    router.push('/admin/login')
  }
}

async function submitPassword() {
  if (!pwdFormRef.value) return
  const valid = await pwdFormRef.value.validate().catch(() => false)
  if (!valid) return
  pwdSubmitting.value = true
  try {
    await changePasswordApi({
      old_password: pwdForm.old_password,
      new_password: pwdForm.new_password,
    })
    pwdDialogVisible.value = false
    authStore.logout()
    ElMessage.success('密码修改成功，请重新登录')
    router.push('/admin/login')
  } finally {
    pwdSubmitting.value = false
  }
}
</script>

<style scoped>
.admin-layout {
  height: 100vh;
  overflow: hidden;
}

.admin-aside {
  background-color: #111827;
  transition: width 0.2s ease;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.brand {
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #f9fafb;
  font-weight: 600;
  font-size: 16px;
  cursor: pointer;
  border-bottom: 1px solid #1f2937;
}

.aside-menu {
  border-right: none;
  flex: 1;
  overflow-y: auto;
}

.aside-menu :deep(.el-menu-item.is-active) {
  background-color: #2563eb;
}

.main-container {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.admin-header {
  height: 56px;
  background: #ffffff;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
}

.header-left,
.header-right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.collapse-btn {
  padding: 4px 6px;
}

.user-dropdown {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: var(--text-primary);
}

.user-name {
  font-size: 14px;
}

.admin-main {
  background: var(--bg-page);
  padding: 20px;
  overflow-y: auto;
}
</style>
