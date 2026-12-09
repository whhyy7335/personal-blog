import request from '@/utils/request'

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
  return request.post<never, LoginResult>('/admin/auth/login', data)
}

export function getMeApi() {
  return request.get<never, UserInfo>('/admin/auth/me')
}

export function changePasswordApi(data: { old_password: string; new_password: string }) {
  return request.put<never, null>('/admin/auth/password', data)
}

export function healthCheckApi() {
  return request.get<never, { status: string; database: string }>('/health')
}
