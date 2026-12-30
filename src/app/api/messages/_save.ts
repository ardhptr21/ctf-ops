import { revalidatePath } from "next/cache"
import { z } from "zod"

import {
  isPreviewableImage,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_MB,
  MAX_ATTACHMENTS,
  parseAttachmentUrl,
} from "@/lib/attachments"
import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { getCurrentUser } from "@/lib/auth/session"
import {
  getChannelGroups,
  resolveMentionCatalogForTexts,
  SERVER_ERROR_MESSAGES,
} from "@/lib/bot/server"
import { getBotSettings } from "@/lib/bot/settings"
import { isSameOrigin } from "@/lib/http"
import { resolveMentions } from "@/lib/mentions"
import {
  getActivePendingAttachments,
  getMessage,
  saveMessageWithAttachments,
  type ScheduledMessageAttachment,
  type ScheduledMessageWithAttachments,
  type VerifiedPendingAttachment,
} from "@/lib/messages"
import { formatDateTime, getNextRun, ON_TIME_MS } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import {
  createMessageSchema,
  MESSAGE_SAVE_MODES,
  type MessageState,
} from "@/lib/validations/message"
import { headFile, isStorageReady } from "@/storage"

const keepIdsSchema = z.array(z.uuid()).max(MAX_ATTACHMENTS).default([])
const pendingIdsSchema = z.array(z.uuid()).max(MAX_ATTACHMENTS).default([])
const modeSchema = z.enum(MESSAGE_SAVE_MODES).default("schedule")
const draftMessageIdSchema = z.uuid().optional()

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
  if (!keepIdsParsed.success) return fail(400, "Check the form and try again.")

  const pendingIdsParsed = pendingIdsSchema.safeParse(
    rawObject.pendingUploadIds
  )
  if (!pendingIdsParsed.success) {
    return fail(400, "Check the form and try again.")
  }

  const modeParsed = modeSchema.safeParse(rawObject.mode)
  if (!modeParsed.success) return fail(400, "Check the form and try again.")
  const mode = modeParsed.data

  const draftIdParsed = draftMessageIdSchema.safeParse(rawObject.draftMessageId)
  if (!draftIdParsed.success) return fail(400, "Check the form and try again.")

  const uniquePendingIds = Array.from(new Set(pendingIdsParsed.data))
  if (uniquePendingIds.length > 0 && !isStorageReady) {
    return fail(503, "File storage isn't set up.", "attachments")
  }

  let existing: ScheduledMessageWithAttachments | null = null
  const keptAttachments: ScheduledMessageAttachment[] = []
  let removedAttachments: ScheduledMessageAttachment[] = []
  if (id !== null) {
    existing = await getMessage(id)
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

  const targetMessageId = id ?? draftIdParsed.data ?? crypto.randomUUID()
  if (id === null && draftIdParsed.data) {
    const conflict = await getMessage(draftIdParsed.data)
    if (conflict) {
      return fail(409, "This message was already saved.")
    }
  }

  const totalCount = keptAttachments.length + uniquePendingIds.length
  if (totalCount > MAX_ATTACHMENTS) {
    return fail(400, `Attach up to ${MAX_ATTACHMENTS} files.`, "attachments")
  }

  const pendingAttachments: VerifiedPendingAttachment[] = []
  if (uniquePendingIds.length > 0) {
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
      pendingAttachments.push({
        id: row.id,
        key: row.key,
        fileName: row.fileName,
        contentType: row.contentType,
        fileSize: head.size,
      })
    }
  }

  const totalBytes =
    keptAttachments.reduce((sum, att) => sum + att.fileSize, 0) +
    pendingAttachments.reduce((sum, att) => sum + att.fileSize, 0)
  if (totalBytes > MAX_ATTACHMENT_BYTES) {
    return fail(
      413,
      `Attachments can be up to ${MAX_ATTACHMENT_MB} MB in total.`,
      "attachments"
    )
  }

  const parsed = createMessageSchema(totalCount, mode).safeParse(rawObject)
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
      ...pendingAttachments.map(({ fileName, contentType }) => ({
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
  const now = new Date()

  let state: MessageState = "active"
  let nextRunAt: Date | null = null
  let sendNowAt: Date | null = null

  if (mode === "schedule") {
    nextRunAt = getNextRun(values, timezone, now)
    if (!nextRunAt) {
      return fail(400, `This time has already passed in ${timezone}.`, "time")
    }
  } else if (mode === "draft") {
    state = "draft"
  } else if (mode === "paused") {
    state = "paused"
  } else {
    const bot = await getBotSettings()
    if (bot.state !== "online") {
      return fail(
        400,
        "The bot isn't online. Turn it on in Bot settings first."
      )
    }
    if (
      existing &&
      (existing.lastResult === "sending" ||
        (existing.sendNowAt !== null &&
          now.getTime() - existing.sendNowAt.getTime() < ON_TIME_MS))
    ) {
      return fail(409, "This message is already being sent.")
    }
    sendNowAt = now
    if (existing?.state === "paused" && values.repeat !== "none") {
      state = "paused"
    } else {
      state = "active"
      nextRunAt =
        values.repeat === "none" ? null : getNextRun(values, timezone, now)
    }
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
  const channel = group?.channels.find(
    ({ id: chId }) => chId === values.channelId
  )
  if (!group || !channel) {
    return fail(
      400,
      "This channel no longer exists. Choose another one.",
      "channelId"
    )
  }

  // Resolve human-readable `#channel`, `@role`, and `@user` mentions into
  // Discord's raw `<#id>`, `<@&id>`, `<@id>` syntax before saving.
  const catalog = await resolveMentionCatalogForTexts(
    [values.content, values.embed?.title, values.embed?.description],
    groups
  )
  const resolvedValues = {
    ...values,
    content: resolveMentions(values.content, catalog),
    embed: values.embed
      ? {
          ...values.embed,
          title: resolveMentions(values.embed.title, catalog),
          description: resolveMentions(values.embed.description, catalog),
        }
      : null,
  }

  if (resolvedValues.content.length > 2000) {
    return fail(
      400,
      "Message is over Discord's 2,000-character limit after expanding mentions."
    )
  }
  if (resolvedValues.embed && resolvedValues.embed.title.length > 256) {
    return fail(
      400,
      "Embed title is over Discord's 256-character limit after expanding mentions."
    )
  }
  if (resolvedValues.embed && resolvedValues.embed.description.length > 4096) {
    return fail(
      400,
      "Embed description is over Discord's 4,096-character limit after expanding mentions."
    )
  }

  try {
    const saved = await saveMessageWithAttachments({
      id,
      targetMessageId,
      data: {
        ...resolvedValues,
        guildId,
        channelName: channel.name,
        categoryName: group.category?.name ?? null,
        state,
        nextRunAt,
        sendNowAt,
        ...(mode === "schedule" || mode === "send_now"
          ? { lastError: null }
          : {}),
      },
      keptAttachments,
      removedAttachments,
      pendingAttachments,
    })
    if ("error" in saved) {
      return saved.error === "not_found"
        ? fail(404, "This message was deleted.")
        : fail(
            400,
            "One or more uploaded files expired. Remove and attach them again.",
            "attachments"
          )
    }

    revalidatePath("/dashboard")
    revalidatePath("/dashboard/messages")
    revalidatePath(`/dashboard/messages/${saved.id}`)

    const successMessage =
      mode === "draft"
        ? "Draft saved"
        : mode === "paused"
          ? "Paused message saved"
          : mode === "send_now"
            ? `Sending to #${channel.name}…`
            : `Scheduled for ${formatDateTime(nextRunAt!, timezone)} (${timezone})`

    return Response.json(
      {
        ok: true,
        id: saved.id,
        message: successMessage,
      },
      { status: id === null ? 201 : 200 }
    )
  } catch (error) {
    console.error("Failed to save scheduled message:", error)
    return fail(500, "Could not save the message. Try again.")
  }
}
