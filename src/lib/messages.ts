import "server-only"

import { and, asc, eq, inArray, isNotNull, isNull, lte, ne, or, sql } from "drizzle-orm"

import { db } from "@/db"
import { scheduledMessageAttachments, scheduledMessages } from "@/db/schema"
import { getAttachmentKey } from "@/lib/attachments"
import { getNextRun, ON_TIME_MS } from "@/lib/schedule"
import type { MessageState, MessageValues } from "@/lib/validations/message"
import { deleteFile, getFileLink, isStorageReady, uploadFile } from "@/storage"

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

export type PendingAttachmentUpload = {
  file: File
  fileName: string
  contentType: string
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

export async function saveMessageWithAttachments({
  id,
  data,
  keptAttachments,
  removedAttachments,
  newUploads,
}: {
  id: string | null
  data: MessageData
  keptAttachments: ScheduledMessageAttachment[]
  removedAttachments: ScheduledMessageAttachment[]
  newUploads: PendingAttachmentUpload[]
}): Promise<{ id: string } | null> {
  const messageId = id ?? crypto.randomUUID()
  const prepared = newUploads.map((upload) => ({
    ...upload,
    id: crypto.randomUUID(),
  }))

  const uploadedKeys: string[] = []
  try {
    const uploadResults = await Promise.allSettled(
      prepared.map(async (item) => {
        const key = getAttachmentKey(messageId, item.id)
        await uploadFile(
          key,
          item.file.stream() as AsyncIterable<Uint8Array>,
          item.contentType
        )
        return key
      })
    )
    for (const result of uploadResults) {
      if (result.status === "fulfilled") uploadedKeys.push(result.value)
    }
    const firstFailure = uploadResults.find(
      (result): result is PromiseRejectedResult => result.status === "rejected"
    )
    if (firstFailure) throw firstFailure.reason

    const saved = await db.transaction(async (tx) => {
      if (id === null) {
        await tx.insert(scheduledMessages).values({ id: messageId, ...data })
      } else {
        const updated = await tx
          .update(scheduledMessages)
          .set(data)
          .where(eq(scheduledMessages.id, id))
          .returning({ id: scheduledMessages.id })
        if (updated.length === 0) return false
      }

      if (removedAttachments.length > 0) {
        await tx.delete(scheduledMessageAttachments).where(
          and(
            eq(scheduledMessageAttachments.messageId, messageId),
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

      if (prepared.length > 0) {
        await tx.insert(scheduledMessageAttachments).values(
          prepared.map((item, index) => ({
            id: item.id,
            messageId,
            fileName: item.fileName,
            contentType: item.contentType,
            fileSize: item.file.size,
            position: keptAttachments.length + index,
          }))
        )
      }

      return true
    })

    if (!saved) {
      await deleteKeysBestEffort(uploadedKeys)
      return null
    }
  } catch (error) {
    await deleteKeysBestEffort(uploadedKeys)
    throw error
  }

  if (removedAttachments.length > 0 && isStorageReady) {
    await deleteKeysBestEffort(
      removedAttachments.map((att) => getAttachmentKey(messageId, att.id))
    )
  }

  return { id: messageId }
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
  await Promise.allSettled(
    keys.map(async (key) => {
      try {
        await deleteFile(key)
      } catch (error) {
        console.error(`Could not delete stored file ${key}:`, error)
      }
    })
  )
}
