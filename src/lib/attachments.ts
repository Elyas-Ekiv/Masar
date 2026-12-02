import type { AgentAttachment } from '../types.ts'

export const MAX_ATTACHMENTS = 3
export const MAX_ATTACHMENT_BYTES = 3.5 * 1024 * 1024
export const ACCEPTED_ATTACHMENT_TYPES = 'image/*,text/*,application/pdf,.txt,.md,.csv,.pdf'

const ALLOWED_PREFIXES = ['image/', 'text/']
const ALLOWED_EXACT = new Set(['application/pdf', 'application/json'])

export function isAllowedAttachment(file: File): boolean {
  const mime = (file.type || guessMime(file.name)).toLowerCase()
  if (ALLOWED_EXACT.has(mime)) return true
  return ALLOWED_PREFIXES.some((prefix) => mime.startsWith(prefix))
}

function guessMime(name: string): string {
  const lower = name.toLowerCase()
  if (/\.(png)$/.test(lower)) return 'image/png'
  if (/\.(jpe?g)$/.test(lower)) return 'image/jpeg'
  if (/\.(gif)$/.test(lower)) return 'image/gif'
  if (/\.(webp)$/.test(lower)) return 'image/webp'
  if (/\.(pdf)$/.test(lower)) return 'application/pdf'
  if (/\.(txt|md|markdown|csv|json|log)$/.test(lower)) return 'text/plain'
  return 'application/octet-stream'
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`))
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.readAsDataURL(file)
  })
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`))
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.readAsText(file)
  })
}

/** Lightly compress large images via canvas before sending as data URLs. */
async function compressImage(file: File): Promise<string> {
  if (file.size < 900_000) return readAsDataUrl(file)

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error(`Could not decode ${file.name}`))
      el.src = objectUrl
    })
    const maxEdge = 1600
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height))
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return readAsDataUrl(file)
    ctx.drawImage(img, 0, 0, width, height)
    const quality = file.size > 2_000_000 ? 0.72 : 0.82
    return canvas.toDataURL('image/jpeg', quality)
  } catch {
    return readAsDataUrl(file)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export async function fileToAttachment(file: File): Promise<AgentAttachment> {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error(`${file.name} is too large (max ~3.5MB).`)
  }
  const mimeType = (file.type || guessMime(file.name)).toLowerCase() || 'application/octet-stream'
  if (!isAllowedAttachment(file)) {
    throw new Error(`${file.name}: use an image, text note, or PDF.`)
  }

  if (mimeType.startsWith('image/')) {
    return {
      name: file.name,
      mimeType: mimeType.startsWith('image/') ? mimeType : 'image/jpeg',
      dataUrl: await compressImage(file),
    }
  }

  if (mimeType.startsWith('text/') || mimeType === 'application/json') {
    const text = await readAsText(file)
    return { name: file.name, mimeType, text: text.slice(0, 80_000) }
  }

  // PDF — send as data URL for Anthropic document blocks; template agent only acknowledges.
  return {
    name: file.name,
    mimeType: 'application/pdf',
    dataUrl: await readAsDataUrl(file),
  }
}
