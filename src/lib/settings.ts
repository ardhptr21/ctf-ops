import "server-only"

import { cache } from "react"
import { and, eq, isNotNull } from "drizzle-orm"

import { db } from "@/db"
import { scheduledMessages, settings } from "@/db/schema"
import { getNextRun } from "@/lib/schedule"

export const getSettings = cache(async () => {
  const [row] = await db
    .select({
      timezone: settings.timezone,
      guildId: settings.guildId,
      testChannelId: settings.testChannelId,
      testChannelName: settings.testChannelName,
    })
    .from(settings)
    .where(eq(settings.id, 1))
  return (
    row ?? {
      timezone: "UTC",
      guildId: null,
      testChannelId: null,
      testChannelName: null,
    }
  )
})

export async function saveGuildId(guildId: string) {
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ guildId: settings.guildId })
      .from(settings)
      .where(eq(settings.id, 1))
    const changed = existing?.guildId !== guildId

    await tx
      .insert(settings)
      .values({ id: 1, guildId })
      .onConflictDoUpdate({
        target: settings.id,
        set: changed
          ? { guildId, testChannelId: null, testChannelName: null }
          : { guildId },
      })
  })
}

export async function saveTestChannel(
  channel: { id: string; name: string } | null
) {
  const testChannelId = channel?.id ?? null
  const testChannelName = channel?.name ?? null
  await db
    .insert(settings)
    .values({ id: 1, testChannelId, testChannelName })
    .onConflictDoUpdate({
      target: settings.id,
      set: { testChannelId, testChannelName },
    })
}

/** Scheduled messages keep their date and time, but in the new timezone. */
export async function saveTimezone(timezone: string) {
  await db.transaction(async (tx) => {
    await tx
      .insert(settings)
      .values({ id: 1, timezone })
      .onConflictDoUpdate({ target: settings.id, set: { timezone } })

    const now = new Date()
    const messages = await tx
      .select()
      .from(scheduledMessages)
      .where(
        and(
          eq(scheduledMessages.state, "active"),
          isNotNull(scheduledMessages.nextRunAt)
        )
      )
      .for("update")
    for (const message of messages) {
      const nextRunAt = getNextRun(message, timezone, now)
      await tx
        .update(scheduledMessages)
        .set(
          nextRunAt
            ? { nextRunAt }
            : { nextRunAt: null, lastResult: "missed", lastError: null }
        )
        .where(eq(scheduledMessages.id, message.id))
    }
  })
}
