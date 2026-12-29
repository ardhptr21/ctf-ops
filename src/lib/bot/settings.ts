import "server-only"

import { cache } from "react"
import { and, eq, isNotNull, sql } from "drizzle-orm"

import { db } from "@/db"
import { bot } from "@/db/schema"
import { encrypt } from "@/lib/crypto"

type BotState =
  | "offline"
  | "connecting"
  | "online"
  | "stopping"
  | "error"

export type BotSettings = {
  hasToken: boolean
  name: string | null
  applicationId: string | null
  enabled: boolean
  isProcessRunning: boolean
  state: BotState
  error: (typeof bot.$inferSelect)["error"]
  latencyMs: number | null
}

/** Never includes the token, not even encrypted. */
export const getBotSettings = cache(async (): Promise<BotSettings> => {
  const [row] = await db
    .select({
      hasToken: sql<boolean>`${bot.tokenEncrypted} is not null`,
      name: bot.name,
      applicationId: bot.applicationId,
      enabled: bot.enabled,
      isApplied: sql<boolean>`${bot.appliedRevision} = ${bot.revision}`,
      status: bot.status,
      error: bot.error,
      latencyMs: bot.latencyMs,
      isProcessRunning: sql<boolean>`coalesce(${bot.heartbeatAt} > now() - interval '15 seconds', false)`,
    })
    .from(bot)
    .where(eq(bot.id, 1))

  if (!row) {
    return {
      hasToken: false,
      name: null,
      applicationId: null,
      enabled: false,
      isProcessRunning: false,
      state: "offline",
      error: null,
      latencyMs: null,
    }
  }

  const { isApplied, status, error, latencyMs, ...rest } = row
  const settings = { ...rest, latencyMs: null }
  if (!row.isProcessRunning) return { ...settings, state: "offline", error: null }
  if (isApplied) {
    const isOnline = status === "online"
    return {
      ...settings,
      state: status,
      error,
      latencyMs: isOnline ? latencyMs : null,
    }
  }

  if (row.enabled) return { ...settings, state: "connecting", error: null }
  const isStopping = status === "online" || status === "connecting"
  return { ...settings, state: isStopping ? "stopping" : "offline", error: null }
})

export async function saveBotToken(values: {
  token: string
  applicationId: string
  name: string
}) {
  const settings = {
    tokenEncrypted: encrypt(values.token),
    applicationId: values.applicationId,
    name: values.name,
  }
  await db
    .insert(bot)
    .values({ id: 1, ...settings, revision: 1 })
    .onConflictDoUpdate({
      target: bot.id,
      set: { ...settings, revision: sql`${bot.revision} + 1` },
    })
}

export async function setBotEnabled(enabled: boolean) {
  const updated = await db
    .update(bot)
    .set({ enabled, revision: sql`${bot.revision} + 1` })
    .where(and(eq(bot.id, 1), isNotNull(bot.tokenEncrypted)))
    .returning({ id: bot.id })
  return updated.length > 0
}
