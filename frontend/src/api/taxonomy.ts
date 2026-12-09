import request from '@/utils/request'
import {
  staticCreateCategory,
  staticCreateTag,
  staticDeleteCategory,
  staticDeleteTag,
  staticListAdminCategories,
  staticListAdminTags,
  staticUpdateCategory,
  staticUpdateTag,
} from '@/data/staticDemo'

const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true'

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
  if (isStaticDemo) return staticListAdminCategories()
  return request.get<never, CategoryItem[]>('/admin/categories')
}

export function createCategoryApi(data: CategoryForm) {
  if (isStaticDemo) return staticCreateCategory(data)
  return request.post<never, CategoryItem>('/admin/categories', data)
}

export function updateCategoryApi(id: number, data: CategoryForm) {
  if (isStaticDemo) return staticUpdateCategory(id, data)
  return request.put<never, CategoryItem>(`/admin/categories/${id}`, data)
}

export function deleteCategoryApi(id: number, reassignToDefault = false) {
  if (isStaticDemo) return staticDeleteCategory(id, reassignToDefault)
  return request.delete<never, null>(`/admin/categories/${id}`, {
    params: { reassign_to_default: reassignToDefault },
  })
}

export function listTagsApi(keyword?: string) {
  if (isStaticDemo) return staticListAdminTags(keyword)
  return request.get<never, TagItem[]>('/admin/tags', { params: keyword ? { keyword } : undefined })
}

export function createTagApi(data: TagForm) {
  if (isStaticDemo) return staticCreateTag(data)
  return request.post<never, TagItem>('/admin/tags', data)
}

export function updateTagApi(id: number, data: TagForm) {
  if (isStaticDemo) return staticUpdateTag(id, data)
  return request.put<never, TagItem>(`/admin/tags/${id}`, data)
}

export function deleteTagApi(id: number) {
  if (isStaticDemo) return staticDeleteTag(id)
  return request.delete<never, null>(`/admin/tags/${id}`)
}
