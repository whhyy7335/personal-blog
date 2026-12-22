import request from '@/utils/request'
import {
  cloudAdminChangePasswordApi,
  cloudAdminLoginApi,
  cloudAdminMeApi,
  isCloudCommentEnabled,
} from '@/api/commentCloud'
import {
  staticChangePassword,
  staticGetMe,
  staticHealthCheck,
  staticLogin,
} from '@/data/staticDemo'

const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true'

export interface UserInfo {
  id: number
  username: string
  email: string
  nickname: string
  avatar: string | null
  bio: string | null
  role: string
  is_active: number
  last_login_at: string | null
  created_at: string
}

export interface LoginPayload {
  username: string
  password: string
}

export interface LoginResult {
  access_token: string
  token_type: string
  expires_in: number
  user: UserInfo
}

export function loginApi(data: LoginPayload) {
  if (isStaticDemo && isCloudCommentEnabled) return cloudAdminLoginApi(data)
  if (isStaticDemo) return staticLogin(data)
  return request.post<never, LoginResult>('/admin/auth/login', data)
}

export function getMeApi() {
  if (isStaticDemo && isCloudCommentEnabled) {
    const cached = cloudAdminMeApi()
    if (cached) return Promise.resolve(cached)
    return staticGetMe()
  }
  if (isStaticDemo) return staticGetMe()
  return request.get<never, UserInfo>('/admin/auth/me')
}

export function changePasswordApi(data: { old_password: string; new_password: string }) {
  if (isStaticDemo && isCloudCommentEnabled) return cloudAdminChangePasswordApi(data)
  if (isStaticDemo) return staticChangePassword(data)
  return request.put<never, null>('/admin/auth/password', data)
}

export function healthCheckApi() {
  if (isStaticDemo) return staticHealthCheck()
  return request.get<never, { status: string; database: string }>('/health')
}
