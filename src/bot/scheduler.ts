import { randomBytes } from "node:crypto"

import { and, asc, eq, isNotNull, lte, or } from "drizzle-orm"
import {
  DiscordAPIError,
  RESTJSONErrorCodes,
  type Client,
  type MessageCreateOptions,
} from "discord.js"

import { db } from "@/db/client"
import {
  scheduledMessageAttachments,
  scheduledMessages,
  settings,
} from "@/db/schema"
import { getAttachmentKey } from "@/lib/attachments"
import { getNextRun, ON_TIME_MS } from "@/lib/schedule"
import { getFileBuffer, isStorageReady } from "@/storage/client"

type Message = typeof scheduledMessages.$inferSelect
type SendError = NonNullable<Message["lastError"]>
type DiscordFile = { attachment: Buffer; name: string }

/**
 * Sends scheduled messages. Each run is claimed in the database before it is
 * sent, so a crash can lose a message but never send it twice.
 */
export class MessageScheduler {
  #sending = new Set<Promise<void>>()

  async closeInterrupted() {
    await db
      .update(scheduledMessages)
      .set({ lastResult: "failed", lastError: "interrupted" })
      .where(eq(scheduledMessages.lastResult, "sending"))
  }

  async sendDue(client: Client | null) {
    const now = new Date()
    const due = await db
      .select()
      .from(scheduledMessages)
      .where(
        or(
          and(
            eq(scheduledMessages.state, "active"),
            lte(scheduledMessages.nextRunAt, now)
          ),
          and(
            isNotNull(scheduledMessages.sendNowAt),
            lte(scheduledMessages.sendNowAt, now)
          )
        )
      )
      .orderBy(asc(scheduledMessages.sendNowAt), asc(scheduledMessages.nextRunAt))
      .limit(50)
    if (due.length === 0) return

    const [row] = await db.select().from(settings).where(eq(settings.id, 1))
    const timezone = row?.timezone ?? "UTC"
    const guildId = row?.guildId ?? null

    for (const message of due) {
      let claimed: Message | undefined
      let isMissed = false

      if (message.sendNowAt && message.sendNowAt <= now) {
        isMissed = now.getTime() - message.sendNowAt.getTime() >= ON_TIME_MS
        if (!client && !isMissed) continue

        ;[claimed] = await db
          .update(scheduledMessages)
          .set({
            sendNowAt: null,
            lastRunAt: now,
            lastResult: isMissed ? "missed" : "sending",
            lastError: null,
          })
          .where(
            and(
              eq(scheduledMessages.id, message.id),
              eq(scheduledMessages.sendNowAt, message.sendNowAt)
            )
          )
          .returning()
      } else if (
        message.state === "active" &&
        message.nextRunAt &&
        message.nextRunAt <= now
      ) {
        isMissed = now.getTime() - message.nextRunAt.getTime() >= ON_TIME_MS
        if (!client && !isMissed) continue

        ;[claimed] = await db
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
            and(
              eq(scheduledMessages.id, message.id),
              eq(scheduledMessages.state, "active"),
              eq(scheduledMessages.nextRunAt, message.nextRunAt)
            )
          )
          .returning()
      } else {
        continue
      }

      if (!claimed || isMissed || !client) continue

      // Not awaited: a slow request must not hold up the other messages.
      const sending = this.#sendAndRecord(client, claimed, guildId)
      this.#sending.add(sending)
      void sending.finally(() => this.#sending.delete(sending))
    }
  }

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

  let channel
  try {
    channel = await client.channels.fetch(message.channelId)
  } catch (error) {
    console.error(
      "Could not fetch channel for a scheduled message:",
      error instanceof Error ? error.message : "unknown error"
    )
    return toSendError(error)
  }
  if (!channel?.isSendable()) return "channel_not_found"

  const attachments = await db
    .select()
    .from(scheduledMessageAttachments)
    .where(eq(scheduledMessageAttachments.messageId, message.id))
    .orderBy(asc(scheduledMessageAttachments.position))

  let files: DiscordFile[] = []
  if (attachments.length > 0) {
    if (!isStorageReady) return "attachment_unavailable"
    try {
      files = await Promise.all(
        attachments.map(async (att) => ({
          attachment: await getFileBuffer(getAttachmentKey(message.id, att.id)),
          name: att.fileName,
        }))
      )
    } catch (error) {
      console.error(
        "Could not load attachments for a scheduled message:",
        error instanceof Error ? error.message : "unknown error"
      )
      return "attachment_unavailable"
    }
  }

  try {
    await channel.send(toDiscordMessage(message, files))
    return null
  } catch (error) {
    console.error(
      "Could not send a scheduled message:",
      error instanceof Error ? error.message : "unknown error"
    )
    return toSendError(error)
  }
}

function toDiscordMessage(
  message: Message,
  files: DiscordFile[]
): MessageCreateOptions {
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
    files: files.length > 0 ? files : undefined,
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
    case RESTJSONErrorCodes.RequestEntityTooLarge:
      return "file_too_large"
    default:
      return "rejected"
  }
}
