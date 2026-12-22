<template>
  <el-dialog
    v-model="visitorAuth.authModalVisible"
    width="440px"
    :append-to-body="true"
    class="visitor-auth-dialog"
    destroy-on-close
  >
    <template #header>
      <div class="auth-header">
        <div class="auth-title">
          {{ visitorAuth.authModalTab === 'register' ? '注册读者账号' : '欢迎回到书房' }}
        </div>
        <div class="auth-subtitle">
          {{
            visitorAuth.authModalTab === 'register'
              ? '只需几秒钟，留下短笺就能实时展示'
              : '登录后即可直接发表评论与回信'
          }}
        </div>
      </div>
    </template>

    <el-tabs v-model="visitorAuth.authModalTab" stretch class="auth-tabs">
      <el-tab-pane label="注册账号" name="register">
        <el-form
          ref="regFormRef"
          :model="regForm"
          :rules="regRules"
          label-position="top"
          @submit.prevent="handleRegister"
        >
          <el-form-item label="用户名" prop="username">
            <el-input
              v-model="regForm.username"
              placeholder="2~30 个字符，将显示在评论区"
              maxlength="30"
              clearable
            />
          </el-form-item>

          <el-form-item label="联系邮箱（仅博主可见）" prop="email">
            <el-input
              v-model="regForm.email"
              type="email"
              placeholder="example@domain.com"
              maxlength="120"
              clearable
            />
            <div class="privacy-note">隐私承诺：你的邮箱仅博主在后台可见，绝不会在评论区公开展示。</div>
          </el-form-item>

          <el-form-item label="登录密码" prop="password">
            <el-input
              v-model="regForm.password"
              type="password"
              placeholder="至少 6 位"
              show-password
              maxlength="128"
            />
          </el-form-item>

          <el-form-item label="个人主页（选填）" prop="website">
            <el-input
              v-model="regForm.website"
              placeholder="https://your-site.com"
              maxlength="255"
              clearable
            />
          </el-form-item>

          <button type="submit" class="paint-btn auth-submit" :disabled="submitting">
            {{ submitting ? '注册中...' : '注册并直接留言' }}
          </button>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="已有账号登录" name="login">
        <el-form
          ref="loginFormRef"
          :model="loginForm"
          :rules="loginRules"
          label-position="top"
          @submit.prevent="handleLogin"
        >
          <el-form-item label="用户名或邮箱" prop="identifier">
            <el-input
              v-model="loginForm.identifier"
              placeholder="输入注册时的用户名或邮箱"
              clearable
            />
          </el-form-item>

          <el-form-item label="密码" prop="password">
            <el-input
              v-model="loginForm.password"
              type="password"
              placeholder="输入密码"
              show-password
            />
          </el-form-item>

          <button type="submit" class="paint-btn auth-submit" :disabled="submitting">
            {{ submitting ? '登录中...' : '登录书房' }}
          </button>
        </el-form>
      </el-tab-pane>
    </el-tabs>
  </el-dialog>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { useVisitorAuthStore } from '@/stores/visitorAuth'

const emit = defineEmits<{ (e: 'authenticated'): void }>()

const visitorAuth = useVisitorAuthStore()
const submitting = ref(false)
const regFormRef = ref<FormInstance>()
const loginFormRef = ref<FormInstance>()

const regForm = reactive({
  username: '',
  email: '',
  password: '',
  website: '',
})

const loginForm = reactive({
  identifier: '',
  password: '',
})

const regRules: FormRules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { min: 2, max: 30, message: '用户名长度需在 2 到 30 个字符之间', trigger: 'blur' },
  ],
  email: [
    { required: true, message: '请输入邮箱地址', trigger: 'blur' },
    { type: 'email', message: '邮箱格式不正确', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请设置登录密码', trigger: 'blur' },
    { min: 6, max: 128, message: '密码至少需要 6 位', trigger: 'blur' },
  ],
}

const loginRules: FormRules = {
  identifier: [{ required: true, message: '请输入用户名或邮箱', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

async function handleRegister() {
  if (!regFormRef.value) return
  const valid = await regFormRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const user = await visitorAuth.register({
      username: regForm.username.trim(),
      email: regForm.email.trim(),
      password: regForm.password,
      website: regForm.website.trim() || undefined,
    })
    ElMessage.success(`欢迎你，${user.username}！现在可以直接寄出短笺了`)
    regForm.password = ''
    emit('authenticated')
  } finally {
    submitting.value = false
  }
}

async function handleLogin() {
  if (!loginFormRef.value) return
  const valid = await loginFormRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const user = await visitorAuth.login({
      identifier: loginForm.identifier.trim(),
      password: loginForm.password,
    })
    ElMessage.success(`欢迎回来，${user.username}`)
    loginForm.password = ''
    emit('authenticated')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.auth-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.auth-title {
  font-family: var(--serif);
  font-size: 20px;
  font-weight: 700;
  color: var(--ink, #322723);
}

.auth-subtitle {
  font-size: 13px;
  color: var(--pencil, #8a7970);
}

.auth-tabs {
  margin-top: -6px;
}

.privacy-note {
  margin-top: 5px;
  font-size: 12px;
  line-height: 1.45;
  color: var(--rose-deep, #9c4353);
}

.auth-submit {
  width: 100%;
  margin-top: 6px;
  padding: 10px 18px;
  border: none;
  border-radius: 999px;
  background: var(--rose, #9c4353);
  color: #fffaf4;
  font-family: var(--serif);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.2s ease, opacity 0.2s ease, background-color 0.2s ease;
}

.auth-submit:hover:not(:disabled) {
  background: var(--rose-deep, #7d3240);
  transform: translateY(-1px);
}

.auth-submit:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
</style>
