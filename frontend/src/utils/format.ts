import dayjs from 'dayjs'
import DOMPurify from 'dompurify'

export function formatDateTime(isoStr?: string | null, pattern = 'YYYY-MM-DD HH:mm:ss'): string {
  if (!isoStr) return '-'
  const d = dayjs(isoStr)
  return d.isValid() ? d.format(pattern) : isoStr
}

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html)
}

export function slugifyText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
