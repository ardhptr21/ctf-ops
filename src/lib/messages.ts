import "server-only"

import { asc, eq, sql } from "drizzle-orm"

import { db } from "@/db"
import { scheduledMessages } from "@/db/schema"
import type { MessageValues } from "@/lib/validations/message"

export type ScheduledMessage = typeof scheduledMessages.$inferSelect

type MessageData = MessageValues & {
  guildId: string
  channelName: string
  categoryName: string | null
  nextRunAt: Date
}

/** Upcoming messages first, then the most recent ones. */
export function listMessages() {
  return db
    .select()
    .from(scheduledMessages)
    .orderBy(
      sql`${scheduledMessages.nextRunAt} asc nulls last`,
      sql`${scheduledMessages.lastRunAt} desc nulls last`,
      asc(scheduledMessages.id)
    )
    .limit(200)
}

export async function getMessage(id: string): Promise<ScheduledMessage | null> {
  const [message] = await db
    .select()
    .from(scheduledMessages)
    .where(eq(scheduledMessages.id, id))
  return message ?? null
}

export async function createMessage(data: MessageData) {
  await db.insert(scheduledMessages).values(data)
}

/** Returns false when the message no longer exists. */
export async function updateMessage(id: string, data: MessageData) {
  const updated = await db
    .update(scheduledMessages)
    .set(data)
    .where(eq(scheduledMessages.id, id))
    .returning({ id: scheduledMessages.id })
  return updated.length > 0
}

export async function deleteMessage(id: string) {
  await db.delete(scheduledMessages).where(eq(scheduledMessages.id, id))
}
