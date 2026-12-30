import { z } from "zod"

import {
  dedupeAttachmentName,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_MB,
  MAX_ATTACHMENTS,
  normalizeContentType,
} from "@/lib/attachments"
import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { getCurrentUser } from "@/lib/auth/session"
import { isSameOrigin } from "@/lib/http"
import {
  cancelPendingAttachmentUploads,
  createPendingAttachmentUploads,
} from "@/lib/messages"
import { isStorageReady } from "@/storage"

const presignSchema = z.object({
  messageId: z.uuid().optional(),
  usedNames: z.array(z.string()).max(MAX_ATTACHMENTS).default([]),
  existingCount: z.number().int().min(0).max(MAX_ATTACHMENTS).default(0),
  existingBytes: z.number().int().min(0).default(0),
  files: z
    .array(
      z.object({
        fileName: z.string().trim().min(1).max(255),
        contentType: z.string().trim().max(255).default(""),
        fileSize: z.number().int().positive(),
      })
    )
    .min(1)
    .max(MAX_ATTACHMENTS),
})

const cancelSchema = z.object({
  uploadIds: z.array(z.uuid()).min(1).max(MAX_ATTACHMENTS),
})

function fail(status: number, error: string) {
  return Response.json({ ok: false, error }, { status })
}

/**
 * Step 1 for message attachments: validates limits and returns single-use
 * presigned S3 PUT URLs so attachments upload directly from the browser.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Forbidden.")

  const user = await getCurrentUser()
  if (!user) return fail(401, "Sign in to continue.")
  if (!hasFeature(user, "messages")) return fail(403, FORBIDDEN_MESSAGE)
  if (!isStorageReady) return fail(503, "File storage isn't set up.")

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return fail(400, "Check the attached files and try again.")
  }

  const parsed = presignSchema.safeParse(rawBody)
  if (!parsed.success) {
    return fail(400, "Check the attached files and try again.")
  }

  const { existingCount, existingBytes, files, usedNames } = parsed.data
  if (existingCount + files.length > MAX_ATTACHMENTS) {
    return fail(400, `Attach up to ${MAX_ATTACHMENTS} files.`)
  }

  const addedBytes = files.reduce((sum, file) => sum + file.fileSize, 0)
  if (existingBytes + addedBytes > MAX_ATTACHMENT_BYTES) {
    return fail(
      413,
      `Attachments can be up to ${MAX_ATTACHMENT_MB} MB in total.`
    )
  }

  const taken = new Set(usedNames)
  const normalized = files.map((file) => {
    const fileName = dedupeAttachmentName(file.fileName, taken)
    taken.add(fileName)
    return {
      fileName,
      contentType: normalizeContentType(file.contentType, fileName),
      fileSize: file.fileSize,
    }
  })

  const messageId = parsed.data.messageId ?? crypto.randomUUID()
  try {
    const uploads = await createPendingAttachmentUploads({
      userId: user.id,
      messageId,
      files: normalized,
    })
    return Response.json({ ok: true, messageId, uploads }, { status: 201 })
  } catch (error) {
    console.error("Attachment presign failed:", error)
    return fail(500, "Could not start the file upload. Try again.")
  }
}

/** Cleans up uncommitted attachment uploads when removed or aborted in the UI. */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Forbidden.")

  const user = await getCurrentUser()
  if (!user) return fail(401, "Sign in to continue.")
  if (!hasFeature(user, "messages")) return fail(403, FORBIDDEN_MESSAGE)

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return Response.json({ ok: true })
  }

  const parsed = cancelSchema.safeParse(rawBody)
  if (!parsed.success) return Response.json({ ok: true })

  await cancelPendingAttachmentUploads(user.id, parsed.data.uploadIds)
  return Response.json({ ok: true })
}
