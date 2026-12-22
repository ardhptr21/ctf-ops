import { randomBytes } from "node:crypto"

import { and, asc, eq, lte } from "drizzle-orm"
import {
  DiscordAPIError,
  RESTJSONErrorCodes,
  type Client,
  type MessageCreateOptions,
} from "discord.js"

import { db } from "@/db/client"
import { scheduledMessages, settings } from "@/db/schema"
import { getNextRun, ON_TIME_MS } from "@/lib/schedule"

type Message = typeof scheduledMessages.$inferSelect
type SendError = NonNullable<Message["lastError"]>

/**
 * Sends scheduled messages. Each run is claimed in the database before it is
 * sent, so a crash can lose a message but never send it twice.
 */
export class MessageScheduler {
  #sending = new Set<Promise<void>>()

  /** Call on startup: runs still marked as sending were cut off. */
  async closeInterrupted() {
    await db
      .update(scheduledMessages)
      .set({ lastResult: "failed", lastError: "interrupted" })
      .where(eq(scheduledMessages.lastResult, "sending"))
  }

  /** Pass null while the bot is offline. Runs that get too late are missed. */
  async sendDue(client: Client | null) {
    const now = new Date()
    const due = await db
      .select()
      .from(scheduledMessages)
      .where(lte(scheduledMessages.nextRunAt, now))
      .orderBy(asc(scheduledMessages.nextRunAt))
      .limit(50)
    if (due.length === 0) return

    const [row] = await db.select().from(settings).where(eq(settings.id, 1))
    const timezone = row?.timezone ?? "UTC"
    const guildId = row?.guildId ?? null

    for (const message of due) {
      if (!message.nextRunAt) continue
      const isMissed = now.getTime() - message.nextRunAt.getTime() >= ON_TIME_MS
      // The bot may still connect in time.
      if (!client && !isMissed) continue

      const [claimed] = await db
        .update(scheduledMessages)
        .set({
          nextRunAt:
            message.repeat === "none"
              ? null
              : getNextRun(message, timezone, now),
          lastRunAt: message.nextRunAt,
          lastResult: isMissed ? "missed" : "sending",
          lastError: null,
        })
        .where(
          // Skip it if it was edited or deleted in the meantime.
          and(
            eq(scheduledMessages.id, message.id),
            eq(scheduledMessages.nextRunAt, message.nextRunAt)
          )
        )
        .returning()
      if (!claimed || isMissed || !client) continue

      // Not awaited: a slow request must not hold up the other messages.
      const sending = this.#sendAndRecord(client, claimed, guildId)
      this.#sending.add(sending)
      void sending.finally(() => this.#sending.delete(sending))
    }
  }

  /** Resolves when nothing is being sent any more. */
  async finish() {
    await Promise.all(this.#sending)
  }

  async #sendAndRecord(
    client: Client,
    message: Message,
    guildId: string | null
  ) {
    const error = await send(client, message, guildId)
    try {
      await db
        .update(scheduledMessages)
        .set({ lastResult: error ? "failed" : "sent", lastError: error })
        .where(
          and(
            eq(scheduledMessages.id, message.id),
            eq(scheduledMessages.lastResult, "sending")
          )
        )
    } catch {
      console.error("Could not record the result of a scheduled message")
    }
  }
}

async function send(
  client: Client,
  message: Message,
  guildId: string | null
): Promise<SendError | null> {
  if (message.guildId !== guildId) return "wrong_server"
  try {
    const channel = await client.channels.fetch(message.channelId)
    if (!channel?.isSendable()) return "channel_not_found"
    await channel.send(toDiscordMessage(message))
    return null
  } catch (error) {
    console.error(
      "Could not send a scheduled message:",
      error instanceof Error ? error.message : "unknown error"
    )
    return toSendError(error)
  }
}

function toDiscordMessage(message: Message): MessageCreateOptions {
  const { content, embed, allowMentions } = message
  return {
    content: content || undefined,
    embeds: embed
      ? [
          {
            title: embed.title || undefined,
            description: embed.description || undefined,
            url: embed.url || undefined,
            color: Number.parseInt(embed.color.slice(1), 16),
            image: embed.imageUrl ? { url: embed.imageUrl } : undefined,
            thumbnail: embed.thumbnailUrl
              ? { url: embed.thumbnailUrl }
              : undefined,
            footer: embed.footer ? { text: embed.footer } : undefined,
          },
        ]
      : undefined,
    allowedMentions: {
      parse: allowMentions ? ["everyone", "roles", "users"] : [],
    },
    // Lets Discord drop duplicates when a request is retried.
    nonce: randomBytes(12).toString("hex"),
    enforceNonce: true,
  }
}

function toSendError(error: unknown): SendError {
  if (!(error instanceof DiscordAPIError)) return "unavailable"
  switch (error.code) {
    case RESTJSONErrorCodes.UnknownChannel:
      return "channel_not_found"
    case RESTJSONErrorCodes.MissingAccess:
    case RESTJSONErrorCodes.MissingPermissions:
      return "missing_permission"
    default:
      return "rejected"
  }
}
