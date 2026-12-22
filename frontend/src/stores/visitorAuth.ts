import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  VISITOR_TOKEN_KEY,
  VISITOR_USER_KEY,
  visitorLoginApi,
  visitorMeApi,
  visitorRegisterApi,
  type VisitorUser,
} from '@/api/commentCloud'

function loadCachedVisitor(): VisitorUser | null {
  try {
    const raw = localStorage.getItem(VISITOR_USER_KEY)
    return raw ? (JSON.parse(raw) as VisitorUser) : null
  } catch {
    return null
  }
}

export const useVisitorAuthStore = defineStore('visitorAuth', () => {
  const token = ref<string>(localStorage.getItem(VISITOR_TOKEN_KEY) || '')
  const user = ref<VisitorUser | null>(loadCachedVisitor())
  const authModalVisible = ref(false)
  const authModalTab = ref<'register' | 'login'>('register')

  const isLoggedIn = computed(() => Boolean(token.value && user.value))

  function persist(accessToken: string, nextUser: VisitorUser) {
    token.value = accessToken
    user.value = nextUser
    try {
      localStorage.setItem(VISITOR_TOKEN_KEY, accessToken)
      localStorage.setItem(VISITOR_USER_KEY, JSON.stringify(nextUser))
    } catch {
      // ignore storage quota errors
    }
  }

  function openRegister() {
    authModalTab.value = 'register'
    authModalVisible.value = true
  }

  function openLogin() {
    authModalTab.value = 'login'
    authModalVisible.value = true
  }

  function closeModal() {
    authModalVisible.value = false
  }

  async function register(payload: {
    username: string
    email: string
    password: string
    website?: string
  }) {
    const res = await visitorRegisterApi(payload)
    persist(res.access_token, res.user)
    authModalVisible.value = false
    return res.user
  }

  async function login(payload: { identifier: string; password: string }) {
    const res = await visitorLoginApi(payload)
    persist(res.access_token, res.user)
    authModalVisible.value = false
    return res.user
  }

  async function refreshMe() {
    if (!token.value) return null
    try {
      const me = await visitorMeApi()
      user.value = me
      localStorage.setItem(VISITOR_USER_KEY, JSON.stringify(me))
      return me
    } catch {
      logout()
      return null
    }
  }

  function logout() {
    token.value = ''
    user.value = null
    try {
      localStorage.removeItem(VISITOR_TOKEN_KEY)
      localStorage.removeItem(VISITOR_USER_KEY)
    } catch {
      // ignore storage access errors
    }
  }

  return {
    token,
    user,
    isLoggedIn,
    authModalVisible,
    authModalTab,
    openRegister,
    openLogin,
    closeModal,
    register,
    login,
    refreshMe,
    logout,
  }
})
