import { supabase, getSignedStorageUrl, uploadPrivateFile } from '../supabase.js'

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5 MB

export function validateImageFile(file) {
  if (!file) return { ok: false, error: 'No file selected.' }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return { ok: false, error: 'Only JPG, PNG and WebP images are allowed.' }
  }
  if (file.size > MAX_IMAGE_SIZE) {
    return { ok: false, error: 'Image must be smaller than 5 MB.' }
  }
  return { ok: true, error: '' }
}

export function compressImage(file, maxWidth = 1200, quality = 0.8) {
  return new Promise((resolve) => {
    if (!file || !file.type.startsWith('image/')) {
      resolve(file)
      return
    }
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let width = img.width
        let height = img.height
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width)
          width = maxWidth
        }
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file)
              return
            }
            const compressed = new File([blob], file.name, { type: file.type })
            resolve(compressed)
          },
          file.type,
          quality
        )
      }
      img.onerror = () => resolve(file)
      img.src = e.target.result
    }
    reader.onerror = () => resolve(file)
    reader.readAsDataURL(file)
  })
}

export async function uploadImage(bucket, userId, file, options = {}) {
  const validation = validateImageFile(file)
  if (!validation.ok) {
    return { data: null, error: new Error(validation.error) }
  }
  const compressed = options.compress !== false ? await compressImage(file) : file
  try {
    const path = await uploadPrivateFile(bucket, userId, compressed)
    const signedUrl = await getSignedStorageUrl(bucket, path)
    return { data: { path, signedUrl }, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export function getPublicImageUrl(bucket, path) {
  if (!bucket || !path) return ''
  try {
    const { data } = supabase.storage.from(bucket).getPublicUrl(path)
    return data?.publicUrl || ''
  } catch {
    return ''
  }
}

export async function refreshSignedUrl(bucket, path) {
  if (!bucket || !path) {
    throw new Error('Missing bucket or path for signed URL refresh')
  }
  return getSignedStorageUrl(bucket, path)
}

export async function deleteStorageFile(bucket, path) {
  if (!bucket || !path) return { error: new Error('Missing bucket or path') }
  try {
    const { error } = await supabase.storage.from(bucket).remove([path])
    return { error }
  } catch (error) {
    return { error }
  }
}

export function formatFileSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}