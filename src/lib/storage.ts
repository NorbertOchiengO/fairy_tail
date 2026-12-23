import { env } from './env'
import { supabase } from './supabase'

export type Bucket = 'public-media' | 'private-docs'

/** Public URL for an object in the public media bucket (with optional on-the-fly resizing via Supabase Image Transformations). */
export function publicMediaUrl(path: string, width?: number): string {
  if (!supabase) return path
  if (width) {
    return `${env.supabaseUrl}/storage/v1/render/image/public/${env.publicBucket}/${path}?width=${width}&quality=78&resize=cover`
  }
  return supabase.storage.from(env.publicBucket).getPublicUrl(path).data.publicUrl
}

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return 'Please choose a JPEG, PNG, WebP or AVIF image.'
  if (file.size > MAX_UPLOAD_BYTES) return `Image is too large (max ${MAX_UPLOAD_BYTES / 1024 / 1024} MB).`
  return null
}

export interface UploadResult {
  /** Value to store in `storage_path` columns. */
  path: string
}

/**
 * Upload an image to the public media bucket with progress (XHR so we get real upload progress events).
 * Demo mode: converts the file to a data URL (kept in the local demo store only).
 */
export async function uploadImage(
  file: File,
  folder: string,
  onProgress?: (pct: number) => void,
): Promise<UploadResult> {
  const problem = validateImageFile(file)
  if (problem) throw new Error(problem)
  if (!supabase) {
    onProgress?.(10)
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const fr = new FileReader()
      fr.onload = () => resolve(String(fr.result))
      fr.onerror = () => reject(new Error('Could not read the file.'))
      fr.readAsDataURL(file)
    })
    onProgress?.(100)
    return { path: dataUrl }
  }
  const safe = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-')
  const path = `${folder}/${crypto.randomUUID()}-${safe}`
  const { data: sess } = await supabase.auth.getSession()
  const token = sess.session?.access_token
  if (!token) throw new Error('You must be signed in to upload.')
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${env.supabaseUrl}/storage/v1/object/${env.publicBucket}/${path}`)
    xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.setRequestHeader('apikey', env.supabaseAnonKey)
    xhr.setRequestHeader('x-upsert', 'false')
    xhr.setRequestHeader('Content-Type', file.type)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status}). You may not have permission.`)))
    xhr.onerror = () => reject(new Error('Network error during upload.'))
    xhr.send(file)
  })
  return { path }
}
