import request from '@/utils/request'

export interface CategoryItem {
  id: number
  name: string
  slug: string
  description: string
  sort_order: number
  article_count: number
  created_at: string
  updated_at: string
}

export interface CategoryForm {
  name: string
  slug: string
  description: string
  sort_order: number
}

export interface TagItem {
  id: number
  name: string
  slug: string
  color: string
  article_count: number
  created_at: string
}

export interface TagForm {
  name: string
  slug: string
  color: string
}

export function listCategoriesApi() {
  return request.get<never, CategoryItem[]>('/admin/categories')
}

export function createCategoryApi(data: CategoryForm) {
  return request.post<never, CategoryItem>('/admin/categories', data)
}

export function updateCategoryApi(id: number, data: CategoryForm) {
  return request.put<never, CategoryItem>(`/admin/categories/${id}`, data)
}

export function deleteCategoryApi(id: number, reassignToDefault = false) {
  return request.delete<never, null>(`/admin/categories/${id}`, {
    params: { reassign_to_default: reassignToDefault },
  })
}

export function listTagsApi(keyword?: string) {
  return request.get<never, TagItem[]>('/admin/tags', { params: keyword ? { keyword } : undefined })
}

export function createTagApi(data: TagForm) {
  return request.post<never, TagItem>('/admin/tags', data)
}

export function updateTagApi(id: number, data: TagForm) {
  return request.put<never, TagItem>(`/admin/tags/${id}`, data)
}

export function deleteTagApi(id: number) {
  return request.delete<never, null>(`/admin/tags/${id}`)
}
