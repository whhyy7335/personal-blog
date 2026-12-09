import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'

export interface ApiResponse<T = unknown> {
  code: number
  message: string
  data: T
}

export interface PageResult<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

const TOKEN_KEY = 'blog_admin_token'

const request: AxiosInstance = axios.create({
  baseURL: '/api/v1',
  timeout: 15000,
})

request.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

request.interceptors.response.use(
  (response) => {
    if (response.config.responseType === 'blob') {
      return response
    }
    const payload = response.data as ApiResponse<unknown>
    if (payload && typeof payload.code === 'number') {
      if (payload.code !== 0) {
        ElMessage.error(payload.message || '请求失败')
        return Promise.reject(new Error(payload.message || '请求失败'))
      }
      return payload.data as never
    }
    return response.data
  },
  (error: AxiosError<ApiResponse<unknown>>) => {
    const status = error.response?.status
    const msg = error.response?.data?.message || error.message || '网络异常'
    if (status === 401) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem('blog_admin_user')
      const path = window.location.pathname
      if (path.startsWith('/admin') && !path.startsWith('/admin/login')) {
        ElMessage.error('登录已过期，请重新登录')
        const redirect = encodeURIComponent(path + window.location.search)
        window.location.href = `/admin/login?redirect=${redirect}`
      }
    } else if (status !== 422 || !error.response?.data?.data) {
      ElMessage.error(msg)
    }
    return Promise.reject(error)
  }
)

export async function downloadBlob(url: string, fallbackName: string): Promise<void> {
  const response = await request.get(url, { responseType: 'blob' }) as unknown as {
    data: Blob
    headers: Record<string, string>
  }
  const disposition = response.headers['content-disposition'] || ''
  const match = disposition.match(/filename="?([^"]+)"?/)
  const filename = match ? decodeURIComponent(match[1]) : fallbackName

  const blobUrl = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(blobUrl)
}

export default request
