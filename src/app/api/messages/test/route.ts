import { z } from "zod"

import {
  getAttachmentKey,
  isPreviewableImage,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_MB,
  MAX_ATTACHMENTS,
  parseAttachmentUrl,
} from "@/lib/attachments"
import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { getCurrentUser } from "@/lib/auth/session"
import {
  resolveMentionCatalogForTexts,
  sendTestMessage,
  type TestAttachmentRef,
} from "@/lib/bot/server"
import { isSameOrigin } from "@/lib/http"
import { resolveMentions } from "@/lib/mentions"
import {
  getActivePendingAttachments,
  getMessage,
  type ScheduledMessageAttachment,
} from "@/lib/messages"
import { createTestMessageSchema } from "@/lib/validations/message"
import { headFile, isStorageReady } from "@/storage"

const keepIdsSchema = z.array(z.uuid()).max(MAX_ATTACHMENTS).default([])
const pendingIdsSchema = z.array(z.uuid()).max(MAX_ATTACHMENTS).default([])
const optionalIdSchema = z.uuid().optional()

function fail(
  status: number,
  error: string,
  field?: "attachments"
) {
  return Response.json(
    field ? { ok: false, error, field } : { ok: false, error },
    { status }
  )
}

/** Sends a non-destructive preview copy from the editor to the global test channel. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Forbidden.")

  const user = await getCurrentUser()
  if (!user) return fail(401, "Sign in to continue.")
  if (!hasFeature(user, "messages")) return fail(403, FORBIDDEN_MESSAGE)

  let parsedJson: unknown
  try {
    parsedJson = await request.json()
  } catch {
    return fail(400, "Check the form and try again.")
  }

  const rawObject =
    parsedJson && typeof parsedJson === "object"
      ? (parsedJson as Record<string, unknown>)
      : null
  if (!rawObject) return fail(400, "Check the form and try again.")

  const keepIdsParsed = keepIdsSchema.safeParse(rawObject.keepAttachmentIds)
  const pendingIdsParsed = pendingIdsSchema.safeParse(
    rawObject.pendingUploadIds
  )
  const messageIdParsed = optionalIdSchema.safeParse(rawObject.messageId)
  const draftIdParsed = optionalIdSchema.safeParse(rawObject.draftMessageId)
  if (
    !keepIdsParsed.success ||
    !pendingIdsParsed.success ||
    !messageIdParsed.success ||
    !draftIdParsed.success
  ) {
    return fail(400, "Check the form and try again.")
  }

  const uniquePendingIds = Array.from(new Set(pendingIdsParsed.data))
  if (uniquePendingIds.length > 0 && !isStorageReady) {
    return fail(503, "File storage isn't set up.", "attachments")
  }

  const keptAttachments: ScheduledMessageAttachment[] = []
  if (messageIdParsed.data) {
    const existing = await getMessage(messageIdParsed.data)
    if (!existing) return fail(404, "This message was deleted.")

    const byId = new Map(existing.attachments.map((att) => [att.id, att]))
    const keptSet = new Set<string>()
    for (const keepId of keepIdsParsed.data) {
      const att = byId.get(keepId)
      if (att && !keptSet.has(keepId)) {
        keptAttachments.push(att)
        keptSet.add(keepId)
      }
    }
  }

  const targetMessageId = messageIdParsed.data ?? draftIdParsed.data
  const pendingRefs: (TestAttachmentRef & { fileSize: number })[] = []
  if (uniquePendingIds.length > 0) {
    if (!targetMessageId) {
      return fail(
        400,
        "One or more uploaded files expired. Remove and attach them again.",
        "attachments"
      )
    }

    const rows = await getActivePendingAttachments(
      user.id,
      targetMessageId,
      uniquePendingIds
    )
    const rowById = new Map(rows.map((row) => [row.id, row]))
    if (rowById.size !== uniquePendingIds.length) {
      return fail(
        400,
        "One or more uploaded files expired. Remove and attach them again.",
        "attachments"
      )
    }

    const ordered = uniquePendingIds.map((uploadId) => rowById.get(uploadId)!)
    const heads = await Promise.all(ordered.map((row) => headFile(row.key)))
    for (const [index, row] of ordered.entries()) {
      const head = heads[index]
      if (!head || head.size <= 0) {
        return fail(
          400,
          `Uploaded file "${row.fileName}" wasn't found. Try attaching it again.`,
          "attachments"
        )
      }
      pendingRefs.push({
        key: row.key,
        fileName: row.fileName,
        contentType: row.contentType,
        fileSize: head.size,
      })
    }
  }

  const totalCount = keptAttachments.length + pendingRefs.length
  if (totalCount > MAX_ATTACHMENTS) {
    return fail(400, `Attach up to ${MAX_ATTACHMENTS} files.`, "attachments")
  }

  const totalBytes =
    keptAttachments.reduce((sum, att) => sum + att.fileSize, 0) +
    pendingRefs.reduce((sum, att) => sum + att.fileSize, 0)
  if (totalBytes > MAX_ATTACHMENT_BYTES) {
    return fail(
      413,
      `Attachments can be up to ${MAX_ATTACHMENT_MB} MB in total.`,
      "attachments"
    )
  }

  const parsed = createTestMessageSchema(totalCount).safeParse(rawObject)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    return fail(400, firstIssue?.message ?? "Check the form and try again.")
  }

  const allAttachments: TestAttachmentRef[] = [
    ...keptAttachments.map((att) => ({
      key: getAttachmentKey(att.messageId, att.id),
      fileName: att.fileName,
      contentType: att.contentType,
    })),
    ...pendingRefs.map(({ key, fileName, contentType }) => ({
      key,
      fileName,
      contentType,
    })),
  ]

  if (parsed.data.embed) {
    const byName = new Map(allAttachments.map((att) => [att.fileName, att]))
    for (const url of [
      parsed.data.embed.imageUrl,
      parsed.data.embed.thumbnailUrl,
    ]) {
      const refName = parseAttachmentUrl(url)
      if (!refName) continue
      const match = byName.get(refName)
      if (!match || !isPreviewableImage(match.contentType, match.fileName)) {
        return fail(
          400,
          `Attached image "${refName}" is missing. Choose another image.`,
          "attachments"
        )
      }
    }
  }

  const catalog = await resolveMentionCatalogForTexts([
    parsed.data.content,
    parsed.data.embed?.title,
    parsed.data.embed?.description,
  ])
  const resolvedContent = resolveMentions(parsed.data.content, catalog)
  const resolvedEmbed = parsed.data.embed
    ? {
        ...parsed.data.embed,
        title: resolveMentions(parsed.data.embed.title, catalog),
        description: resolveMentions(parsed.data.embed.description, catalog),
      }
    : null

  const result = await sendTestMessage({
    content: resolvedContent,
    embed: resolvedEmbed,
    attachments: allAttachments,
  })
  if (!result.ok) return fail(400, result.error)

  return Response.json({
    ok: true,
    message: `Test sent to #${result.channelName}`,
  })
}
