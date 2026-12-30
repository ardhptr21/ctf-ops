import "server-only"

import {
  and,
  asc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  like,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm"

import { db } from "@/db"
import {
  pendingUploads,
  scheduledMessageAttachments,
  scheduledMessages,
} from "@/db/schema"
import { getAttachmentKey } from "@/lib/attachments"
import { getNextRun, ON_TIME_MS } from "@/lib/schedule"
import type { MessageState, MessageValues } from "@/lib/validations/message"
import {
  deleteFiles,
  getFileLink,
  getUploadUrl,
  isStorageReady,
} from "@/storage"

const PENDING_ATTACHMENT_TTL_MS = 15 * 60_000

export type ScheduledMessage = typeof scheduledMessages.$inferSelect
export type ScheduledMessageAttachment =
  typeof scheduledMessageAttachments.$inferSelect

export type ScheduledMessageListItem = ScheduledMessage & {
  attachmentCount: number
  firstAttachmentName: string | null
}

export type ScheduledMessageWithAttachments = ScheduledMessage & {
  attachments: ScheduledMessageAttachment[]
}

type MessageData = MessageValues & {
  guildId: string
  channelName: string
  categoryName: string | null
  state: MessageState
  nextRunAt: Date | null
  sendNowAt?: Date | null
  lastError?: ScheduledMessage["lastError"]
}

export type VerifiedPendingAttachment = {
  id: string
  key: string
  fileName: string
  contentType: string
  fileSize: number
}

export type AttachmentPresignRequest = {
  fileName: string
  contentType: string
  fileSize: number
}

export type AttachmentPresignItem = {
  uploadId: string
  uploadUrl: string
  fileName: string
  contentType: string
  fileSize: number
}

export function getAttachmentOwnerKey(userId: string, messageId: string) {
  return `${userId}:${messageId}`
}

export async function listMessages(): Promise<ScheduledMessageListItem[]> {
  const messages = await db
    .select()
    .from(scheduledMessages)
    .orderBy(
      sql`${scheduledMessages.sendNowAt} asc nulls last`,
      sql`${scheduledMessages.nextRunAt} asc nulls last`,
      sql`case ${scheduledMessages.state} when 'draft' then 0 when 'paused' then 1 else 2 end`,
      sql`${scheduledMessages.lastRunAt} desc nulls last`,
      asc(scheduledMessages.id)
    )
    .limit(200)

  if (messages.length === 0) return []

  const attachments = await db
    .select({
      messageId: scheduledMessageAttachments.messageId,
      fileName: scheduledMessageAttachments.fileName,
    })
    .from(scheduledMessageAttachments)
    .where(
      inArray(
        scheduledMessageAttachments.messageId,
        messages.map(({ id }) => id)
      )
    )
    .orderBy(asc(scheduledMessageAttachments.position))

  const summary = new Map<string, { count: number; firstName: string }>()
  for (const { messageId, fileName } of attachments) {
    const entry = summary.get(messageId)
    if (entry) entry.count += 1
    else summary.set(messageId, { count: 1, firstName: fileName })
  }

  return messages.map((message) => {
    const entry = summary.get(message.id)
    return {
      ...message,
      attachmentCount: entry?.count ?? 0,
      firstAttachmentName: entry?.firstName ?? null,
    }
  })
}

export async function getMessage(
  id: string
): Promise<ScheduledMessageWithAttachments | null> {
  const [message] = await db
    .select()
    .from(scheduledMessages)
    .where(eq(scheduledMessages.id, id))
  if (!message) return null

  const attachments = await db
    .select()
    .from(scheduledMessageAttachments)
    .where(eq(scheduledMessageAttachments.messageId, id))
    .orderBy(asc(scheduledMessageAttachments.position))

  return { ...message, attachments }
}

export async function getAttachmentLink(id: string) {
  if (!isStorageReady) return null
  const [attachment] = await db
    .select()
    .from(scheduledMessageAttachments)
    .where(eq(scheduledMessageAttachments.id, id))
  if (!attachment) return null
  return getFileLink(
    getAttachmentKey(attachment.messageId, attachment.id),
    attachment.fileName,
    attachment.contentType
  )
}

/**
 * Reserves `pending_uploads` rows and returns single-use presigned S3 PUT URLs
 * scoped to `userId` and `messageId`.
 */
export async function createPendingAttachmentUploads({
  userId,
  messageId,
  files,
}: {
  userId: string
  messageId: string
  files: AttachmentPresignRequest[]
}): Promise<AttachmentPresignItem[]> {
  const ownerKey = getAttachmentOwnerKey(userId, messageId)
  const expiresAt = new Date(Date.now() + PENDING_ATTACHMENT_TTL_MS)

  const prepared = files.map((file) => {
    const id = crypto.randomUUID()
    return {
      id,
      key: getAttachmentKey(messageId, id),
      purpose: "message_attachment" as const,
      ownerKey,
      fileName: file.fileName,
      contentType: file.contentType,
      expectedSize: file.fileSize,
      expiresAt,
    }
  })

  await db.insert(pendingUploads).values(prepared)

  try {
    return await Promise.all(
      prepared.map(async (item) => ({
        uploadId: item.id,
        uploadUrl: await getUploadUrl({
          key: item.key,
          contentType: item.contentType,
          contentLength: item.expectedSize,
        }),
        fileName: item.fileName,
        contentType: item.contentType,
        fileSize: item.expectedSize,
      }))
    )
  } catch (error) {
    await db
      .delete(pendingUploads)
      .where(
        inArray(
          pendingUploads.id,
          prepared.map((item) => item.id)
        )
      )
    throw error
  }
}

export async function getActivePendingAttachments(
  userId: string,
  messageId: string,
  uploadIds: string[]
) {
  if (uploadIds.length === 0) return []
  const ownerKey = getAttachmentOwnerKey(userId, messageId)
  return db
    .select()
    .from(pendingUploads)
    .where(
      and(
        inArray(pendingUploads.id, uploadIds),
        eq(pendingUploads.purpose, "message_attachment"),
        eq(pendingUploads.ownerKey, ownerKey),
        gt(pendingUploads.expiresAt, new Date())
      )
    )
}

export async function cancelPendingAttachmentUploads(
  userId: string,
  uploadIds: string[]
) {
  if (uploadIds.length === 0) return
  const rows = await db
    .select({ id: pendingUploads.id, key: pendingUploads.key })
    .from(pendingUploads)
    .where(
      and(
        inArray(pendingUploads.id, uploadIds),
        eq(pendingUploads.purpose, "message_attachment"),
        like(pendingUploads.ownerKey, `${userId}:%`)
      )
    )
  if (rows.length === 0) return

  if (isStorageReady) {
    const { deleted } = await deleteFiles(rows.map((row) => row.key))
    const deletedSet = new Set(deleted)
    const idsToDelete = rows
      .filter((row) => deletedSet.has(row.key))
      .map((row) => row.id)
    if (idsToDelete.length > 0) {
      await db
        .delete(pendingUploads)
        .where(inArray(pendingUploads.id, idsToDelete))
    }
    return
  }

  await db
    .delete(pendingUploads)
    .where(
      inArray(
        pendingUploads.id,
        rows.map((row) => row.id)
      )
    )
}

export async function saveMessageWithAttachments({
  id,
  targetMessageId,
  data,
  keptAttachments,
  removedAttachments,
  pendingAttachments,
}: {
  id: string | null
  targetMessageId: string
  data: MessageData
  keptAttachments: ScheduledMessageAttachment[]
  removedAttachments: ScheduledMessageAttachment[]
  pendingAttachments: VerifiedPendingAttachment[]
}): Promise<{ id: string } | { error: "not_found" | "pending_missing" }> {
  const result = await db.transaction(async (tx) => {
    if (pendingAttachments.length > 0) {
      const claimed = await tx
        .delete(pendingUploads)
        .where(
          inArray(
            pendingUploads.id,
            pendingAttachments.map((item) => item.id)
          )
        )
        .returning({ id: pendingUploads.id })
      if (claimed.length !== pendingAttachments.length) {
        return { error: "pending_missing" as const }
      }
    }

    if (id === null) {
      await tx
        .insert(scheduledMessages)
        .values({ id: targetMessageId, ...data })
    } else {
      const updated = await tx
        .update(scheduledMessages)
        .set(data)
        .where(eq(scheduledMessages.id, id))
        .returning({ id: scheduledMessages.id })
      if (updated.length === 0) return { error: "not_found" as const }
    }

    if (removedAttachments.length > 0) {
      await tx.delete(scheduledMessageAttachments).where(
        and(
          eq(scheduledMessageAttachments.messageId, targetMessageId),
          inArray(
            scheduledMessageAttachments.id,
            removedAttachments.map((att) => att.id)
          )
        )
      )
    }

    for (const [index, att] of keptAttachments.entries()) {
      if (att.position !== index) {
        await tx
          .update(scheduledMessageAttachments)
          .set({ position: index })
          .where(eq(scheduledMessageAttachments.id, att.id))
      }
    }

    if (pendingAttachments.length > 0) {
      await tx.insert(scheduledMessageAttachments).values(
        pendingAttachments.map((item, index) => ({
          id: item.id,
          messageId: targetMessageId,
          fileName: item.fileName,
          contentType: item.contentType,
          fileSize: item.fileSize,
          position: keptAttachments.length + index,
        }))
      )
    }

    return { id: targetMessageId }
  })

  if ("error" in result) return result

  if (removedAttachments.length > 0 && isStorageReady) {
    await deleteKeysBestEffort(
      removedAttachments.map((att) => getAttachmentKey(targetMessageId, att.id))
    )
  }

  return result
}

export async function pauseMessage(
  id: string
): Promise<{ ok: true } | { error: "not_found" | "not_pausable" }> {
  const [existing] = await db
    .select({
      id: scheduledMessages.id,
      state: scheduledMessages.state,
      nextRunAt: scheduledMessages.nextRunAt,
    })
    .from(scheduledMessages)
    .where(eq(scheduledMessages.id, id))
  if (!existing) return { error: "not_found" }
  if (existing.state !== "active" || !existing.nextRunAt) {
    return { error: "not_pausable" }
  }

  const updated = await db
    .update(scheduledMessages)
    .set({ state: "paused", nextRunAt: null })
    .where(
      and(
        eq(scheduledMessages.id, id),
        eq(scheduledMessages.state, "active"),
        isNotNull(scheduledMessages.nextRunAt)
      )
    )
    .returning({ id: scheduledMessages.id })

  return updated.length > 0 ? { ok: true } : { error: "not_pausable" }
}

export async function resumeMessage(
  id: string,
  timezone: string
): Promise<
  | { ok: true; nextRunAt: Date }
  | { error: "not_found" | "not_paused" | "time_passed" }
> {
  const [existing] = await db
    .select()
    .from(scheduledMessages)
    .where(eq(scheduledMessages.id, id))
  if (!existing) return { error: "not_found" }
  if (existing.state !== "paused") return { error: "not_paused" }

  const nextRunAt = getNextRun(existing, timezone, new Date())
  if (!nextRunAt) return { error: "time_passed" }

  const updated = await db
    .update(scheduledMessages)
    .set({ state: "active", nextRunAt })
    .where(
      and(eq(scheduledMessages.id, id), eq(scheduledMessages.state, "paused"))
    )
    .returning({ id: scheduledMessages.id })

  return updated.length > 0 ? { ok: true, nextRunAt } : { error: "not_paused" }
}

export async function queueImmediateSend(
  id: string
): Promise<
  | { ok: true; channelName: string }
  | { error: "not_found" | "already_sending" }
> {
  const [existing] = await db
    .select({
      id: scheduledMessages.id,
      channelName: scheduledMessages.channelName,
      repeat: scheduledMessages.repeat,
      state: scheduledMessages.state,
      nextRunAt: scheduledMessages.nextRunAt,
      sendNowAt: scheduledMessages.sendNowAt,
      lastResult: scheduledMessages.lastResult,
    })
    .from(scheduledMessages)
    .where(eq(scheduledMessages.id, id))
  if (!existing) return { error: "not_found" }
  const now = new Date()
  const staleBefore = new Date(now.getTime() - ON_TIME_MS)
  const hasPendingSendNow =
    existing.sendNowAt !== null && existing.sendNowAt > staleBefore
  if (existing.lastResult === "sending" || hasPendingSendNow) {
    return { error: "already_sending" }
  }

  const nextState: MessageState =
    existing.state === "draft" || existing.repeat === "none"
      ? "active"
      : existing.state
  const nextRunAt = existing.repeat === "none" ? null : existing.nextRunAt

  const updated = await db
    .update(scheduledMessages)
    .set({
      state: nextState,
      nextRunAt,
      sendNowAt: now,
      lastError: null,
    })
    .where(
      and(
        eq(scheduledMessages.id, id),
        or(
          isNull(scheduledMessages.sendNowAt),
          lte(scheduledMessages.sendNowAt, staleBefore)
        ),
        or(
          isNull(scheduledMessages.lastResult),
          ne(scheduledMessages.lastResult, "sending")
        )
      )
    )
    .returning({ channelName: scheduledMessages.channelName })

  const row = updated[0]
  return row
    ? { ok: true, channelName: row.channelName }
    : { error: "already_sending" }
}

export async function deleteMessage(id: string) {
  const attachments = await db
    .select({ id: scheduledMessageAttachments.id })
    .from(scheduledMessageAttachments)
    .where(eq(scheduledMessageAttachments.messageId, id))

  if (attachments.length > 0 && isStorageReady) {
    await deleteKeysBestEffort(
      attachments.map((att) => getAttachmentKey(id, att.id))
    )
  }

  await db.delete(scheduledMessages).where(eq(scheduledMessages.id, id))
}

async function deleteKeysBestEffort(keys: string[]) {
  if (keys.length === 0) return
  try {
    const { failed } = await deleteFiles(keys)
    if (failed.length > 0) {
      console.error(`Could not delete ${failed.length} stored attachment(s)`)
    }
  } catch (error) {
    console.error("Could not delete stored attachments:", error)
  }
}
