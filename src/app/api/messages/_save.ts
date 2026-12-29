import { revalidatePath } from "next/cache"
import { z } from "zod"

import {
  dedupeAttachmentName,
  isPreviewableImage,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_MB,
  MAX_ATTACHMENTS,
  normalizeContentType,
  parseAttachmentUrl,
} from "@/lib/attachments"
import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { getCurrentUser } from "@/lib/auth/session"
import { getChannelGroups, SERVER_ERROR_MESSAGES } from "@/lib/bot/server"
import { isSameOrigin } from "@/lib/http"
import {
  getMessage,
  saveMessageWithAttachments,
  type PendingAttachmentUpload,
  type ScheduledMessageAttachment,
} from "@/lib/messages"
import { formatDateTime, getNextRun } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import { createMessageSchema } from "@/lib/validations/message"
import { isStorageReady } from "@/storage"

const keepIdsSchema = z.array(z.uuid()).max(MAX_ATTACHMENTS).default([])

type ErrorField = "channelId" | "time" | "attachments"

function fail(status: number, error: string, field?: ErrorField) {
  return Response.json(
    field ? { ok: false, error, field } : { ok: false, error },
    { status }
  )
}

export async function handleSaveMessage(
  request: Request,
  id: string | null
): Promise<Response> {
  if (!isSameOrigin(request)) return fail(403, "Forbidden.")

  const user = await getCurrentUser()
  if (!user) return fail(401, "Sign in to continue.")
  if (!hasFeature(user, "messages")) return fail(403, FORBIDDEN_MESSAGE)

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return fail(400, "Could not read the uploaded data.")
  }

  const rawPayload = formData.get("payload")
  if (typeof rawPayload !== "string") {
    return fail(400, "Check the form and try again.")
  }

  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(rawPayload)
  } catch {
    return fail(400, "Check the form and try again.")
  }

  const rawObject =
    parsedJson && typeof parsedJson === "object"
      ? (parsedJson as Record<string, unknown>)
      : null
  if (!rawObject) return fail(400, "Check the form and try again.")

  const keepIdsParsed = keepIdsSchema.safeParse(rawObject.keepAttachmentIds)
  if (!keepIdsParsed.success) return fail(400, "Check the form and try again.")

  const rawFiles = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File)

  if (rawFiles.length > 0 && !isStorageReady) {
    return fail(503, "File storage isn't set up.", "attachments")
  }

  const keptAttachments: ScheduledMessageAttachment[] = []
  let removedAttachments: ScheduledMessageAttachment[] = []
  if (id !== null) {
    const existing = await getMessage(id)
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
    removedAttachments = existing.attachments.filter(
      (att) => !keptSet.has(att.id)
    )
  }

  const totalCount = keptAttachments.length + rawFiles.length
  if (totalCount > MAX_ATTACHMENTS) {
    return fail(400, `Attach up to ${MAX_ATTACHMENTS} files.`, "attachments")
  }

  let totalBytes = keptAttachments.reduce((sum, att) => sum + att.fileSize, 0)
  for (const file of rawFiles) {
    if (file.size === 0) {
      return fail(400, `"${file.name}" is empty.`, "attachments")
    }
    totalBytes += file.size
  }
  if (totalBytes > MAX_ATTACHMENT_BYTES) {
    return fail(
      413,
      `Attachments can be up to ${MAX_ATTACHMENT_MB} MB in total.`,
      "attachments"
    )
  }

  const usedNames = new Set(keptAttachments.map((att) => att.fileName))
  const newUploads: PendingAttachmentUpload[] = rawFiles.map((file) => {
    const fileName = dedupeAttachmentName(file.name, usedNames)
    usedNames.add(fileName)
    return {
      file,
      fileName,
      contentType: normalizeContentType(file.type, fileName),
    }
  })

  const parsed = createMessageSchema(totalCount).safeParse(rawObject)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    return fail(400, firstIssue?.message ?? "Check the form and try again.")
  }
  const values = parsed.data

  // Verify any `attachment://` embed links point to an attached raster image.
  if (values.embed) {
    const allAttachments = [
      ...keptAttachments.map(({ fileName, contentType }) => ({
        fileName,
        contentType,
      })),
      ...newUploads.map(({ fileName, contentType }) => ({
        fileName,
        contentType,
      })),
    ]
    const byName = new Map(allAttachments.map((att) => [att.fileName, att]))

    for (const url of [values.embed.imageUrl, values.embed.thumbnailUrl]) {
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

  const { timezone } = await getSettings()
  const nextRunAt = getNextRun(values, timezone, new Date())
  if (!nextRunAt) {
    return fail(400, `This time has already passed in ${timezone}.`, "time")
  }

  // Look the channel up again instead of trusting names from the browser.
  const result = await getChannelGroups()
  if (!result.ok) {
    return fail(400, SERVER_ERROR_MESSAGES[result.error])
  }
  const { guildId, groups } = result.data
  const group = groups.find(({ channels }) =>
    channels.some((channel) => channel.id === values.channelId)
  )
  const channel = group?.channels.find(({ id: chId }) => chId === values.channelId)
  if (!group || !channel) {
    return fail(
      400,
      "This channel no longer exists. Choose another one.",
      "channelId"
    )
  }

  try {
    const saved = await saveMessageWithAttachments({
      id,
      data: {
        ...values,
        guildId,
        channelName: channel.name,
        categoryName: group.category?.name ?? null,
        nextRunAt,
      },
      keptAttachments,
      removedAttachments,
      newUploads,
    })
    if (!saved) return fail(404, "This message was deleted.")

    revalidatePath("/dashboard/messages")
    revalidatePath(`/dashboard/messages/${saved.id}`)
    return Response.json(
      {
        ok: true,
        id: saved.id,
        message: `Scheduled for ${formatDateTime(nextRunAt, timezone)} (${timezone})`,
      },
      { status: id === null ? 201 : 200 }
    )
  } catch (error) {
    console.error("Failed to save scheduled message:", error)
    return fail(500, "Could not save the message. Try again.")
  }
}
