// Standard Discord bot limits on unboosted servers.
export const MAX_ATTACHMENTS = 10
export const MAX_ATTACHMENT_MB = 10
export const MAX_ATTACHMENT_BYTES = MAX_ATTACHMENT_MB * 1024 * 1024

export const ATTACHMENT_URL_PREFIX = "attachment://"

// Raster images that both browsers and Discord embeds render safely.
const PREVIEWABLE_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
])

const EXTENSION_TO_IMAGE_TYPE: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
}

export function isPreviewableImage(contentType: string, fileName?: string) {
  const normalized = contentType.toLowerCase().split(";")[0]?.trim() ?? ""
  if (PREVIEWABLE_IMAGE_TYPES.has(normalized)) return true
  if (fileName && (!normalized || normalized === "application/octet-stream")) {
    const ext = getExtension(fileName)
    return ext in EXTENSION_TO_IMAGE_TYPE
  }
  return false
}

export function normalizeContentType(contentType: string, fileName: string) {
  const normalized = contentType.toLowerCase().split(";")[0]?.trim() ?? ""
  if (normalized && normalized !== "application/octet-stream") return normalized
  return EXTENSION_TO_IMAGE_TYPE[getExtension(fileName)] ?? "application/octet-stream"
}

export function getAttachmentKey(messageId: string, attachmentId: string) {
  return `messages/${messageId}/${attachmentId}`
}

export function toAttachmentUrl(fileName: string) {
  return `${ATTACHMENT_URL_PREFIX}${fileName}`
}

export function parseAttachmentUrl(url: string) {
  return url.startsWith(ATTACHMENT_URL_PREFIX)
    ? url.slice(ATTACHMENT_URL_PREFIX.length)
    : null
}

/**
 * Discord requires `attachment://` filenames to use only ASCII word chars,
 * hyphens, and dots.
 */
export function sanitizeAttachmentName(rawName: string) {
  const trimmed = rawName.trim()
  const lastDot = trimmed.lastIndexOf(".")
  const hasExt = lastDot > 0 && lastDot < trimmed.length - 1
  const rawBase = hasExt ? trimmed.slice(0, lastDot) : trimmed
  const rawExt = hasExt ? trimmed.slice(lastDot + 1) : ""

  const base = rawBase
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80)
  const ext = rawExt.replace(/[^a-zA-Z0-9]/g, "").slice(0, 16)

  const safeBase = base || "file"
  return ext ? `${safeBase}.${ext}` : safeBase
}

export function dedupeAttachmentName(
  rawName: string,
  usedNames: ReadonlySet<string>
) {
  const safe = sanitizeAttachmentName(rawName)
  if (!usedNames.has(safe)) return safe

  const lastDot = safe.lastIndexOf(".")
  const hasExt = lastDot > 0
  const base = hasExt ? safe.slice(0, lastDot) : safe
  const ext = hasExt ? safe.slice(lastDot) : ""

  let counter = 2
  while (usedNames.has(`${base}-${counter}${ext}`)) counter += 1
  return `${base}-${counter}${ext}`
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getExtension(fileName: string) {
  const dot = fileName.lastIndexOf(".")
  return dot > 0 ? fileName.slice(dot).toLowerCase() : ""
}
