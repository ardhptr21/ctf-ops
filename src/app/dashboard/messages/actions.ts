"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { getAttachmentKey } from "@/lib/attachments"
import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { sendTestMessage } from "@/lib/bot/server"
import { getBotSettings } from "@/lib/bot/settings"
import {
  deleteMessage,
  getMessage,
  pauseMessage,
  queueImmediateSend,
  resumeMessage,
} from "@/lib/messages"
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"

export async function deleteMessageAction(id: unknown) {
  const user = await requireUser()
  if (!hasFeature(user, "messages")) return { error: FORBIDDEN_MESSAGE }

  const parsed = z.uuid().safeParse(id)
  if (parsed.success) await deleteMessage(parsed.data)
  refresh()
}

export async function pauseMessageAction(
  id: unknown
): Promise<{ ok: true } | { error: string }> {
  const user = await requireUser()
  if (!hasFeature(user, "messages")) return { error: FORBIDDEN_MESSAGE }

  const parsed = z.uuid().safeParse(id)
  if (!parsed.success) return { error: "Message not found." }

  const result = await pauseMessage(parsed.data)
  if ("error" in result) {
    return {
      error:
        result.error === "not_found"
          ? "This message was deleted."
          : "Only scheduled messages can be paused.",
    }
  }

  refresh()
  return { ok: true }
}

export async function resumeMessageAction(
  id: unknown
): Promise<{ ok: true; message: string } | { error: string }> {
  const user = await requireUser()
  if (!hasFeature(user, "messages")) return { error: FORBIDDEN_MESSAGE }

  const parsed = z.uuid().safeParse(id)
  if (!parsed.success) return { error: "Message not found." }

  const { timezone } = await getSettings()
  const result = await resumeMessage(parsed.data, timezone)
  if ("error" in result) {
    switch (result.error) {
      case "not_found":
        return { error: "This message was deleted." }
      case "not_paused":
        return { error: "This message isn't paused." }
      case "time_passed":
        return {
          error: `Scheduled time has already passed in ${timezone}. Edit the time or use Send now.`,
        }
    }
  }

  refresh()
  return {
    ok: true,
    message: `Resumed for ${formatDateTime(result.nextRunAt, timezone)} (${timezone})`,
  }
}

export async function sendMessageNowAction(
  id: unknown
): Promise<{ ok: true; message: string } | { error: string }> {
  const user = await requireUser()
  if (!hasFeature(user, "messages")) return { error: FORBIDDEN_MESSAGE }

  const parsed = z.uuid().safeParse(id)
  if (!parsed.success) return { error: "Message not found." }

  const bot = await getBotSettings()
  if (bot.state !== "online") {
    return {
      error: "The bot isn't online. Turn it on in Bot settings first.",
    }
  }

  const result = await queueImmediateSend(parsed.data)
  if ("error" in result) {
    return {
      error:
        result.error === "not_found"
          ? "This message was deleted."
          : "This message is already being sent.",
    }
  }

  refresh()
  return { ok: true, message: `Sending to #${result.channelName}…` }
}

export async function sendTestMessageAction(
  id: unknown
): Promise<{ ok: true; message: string } | { error: string }> {
  const user = await requireUser()
  if (!hasFeature(user, "messages")) return { error: FORBIDDEN_MESSAGE }

  const parsed = z.uuid().safeParse(id)
  if (!parsed.success) return { error: "Message not found." }

  const message = await getMessage(parsed.data)
  if (!message) return { error: "This message was deleted." }

  const result = await sendTestMessage({
    content: message.content,
    embed: message.embed,
    attachments: message.attachments.map((att) => ({
      key: getAttachmentKey(message.id, att.id),
      fileName: att.fileName,
      contentType: att.contentType,
    })),
  })
  if (!result.ok) return { error: result.error }

  return { ok: true, message: `Test sent to #${result.channelName}` }
}
