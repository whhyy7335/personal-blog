import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getMeApi, loginApi, type LoginPayload, type UserInfo } from '@/api/auth'

const TOKEN_KEY = 'blog_admin_token'
const USER_KEY = 'blog_admin_user'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem(TOKEN_KEY) || '')
  const cachedUser = localStorage.getItem(USER_KEY)
  const userInfo = ref<UserInfo | null>(cachedUser ? JSON.parse(cachedUser) : null)

  const isAuthenticated = computed(() => Boolean(token.value))

  async function login(payload: LoginPayload) {
    const res = await loginApi(payload)
    token.value = res.access_token
    userInfo.value = res.user
    localStorage.setItem(TOKEN_KEY, res.access_token)
    localStorage.setItem(USER_KEY, JSON.stringify(res.user))
    return res.user
  }

  async function fetchMe() {
    if (!token.value) return null
    const me = await getMeApi()
    userInfo.value = me
    localStorage.setItem(USER_KEY, JSON.stringify(me))
    return me
  }

  function logout() {
    token.value = ''
    userInfo.value = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  }

  return {
    token,
    userInfo,
    isAuthenticated,
    login,
    fetchMe,
    logout,
  }
})
