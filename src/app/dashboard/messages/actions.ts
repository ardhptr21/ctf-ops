"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { requireUser } from "@/lib/auth/session"
import { getChannelGroups, SERVER_ERROR_MESSAGES } from "@/lib/bot/server"
import { createMessage, deleteMessage, updateMessage } from "@/lib/messages"
import { formatDateTime, getNextRun } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import { messageSchema } from "@/lib/validations/message"

type SaveResult =
  | { ok: true; message: string }
  | { ok: false; error: string; field?: "channelId" | "time" }

/** Creates a message, or updates the one with the given ID. */
export async function saveMessageAction(
  id: unknown,
  input: unknown
): Promise<SaveResult> {
  await requireUser()

  const parsedId = z.uuid().nullable().safeParse(id)
  const parsed = messageSchema.safeParse(input)
  if (!parsedId.success || !parsed.success) {
    return { ok: false, error: "Check the form and try again." }
  }
  const values = parsed.data

  const { timezone } = await getSettings()
  const nextRunAt = getNextRun(values, timezone, new Date())
  if (!nextRunAt) {
    return {
      ok: false,
      field: "time",
      error: `This time has already passed in ${timezone}.`,
    }
  }

  // Look the channel up again instead of trusting names from the browser.
  const result = await getChannelGroups()
  if (!result.ok) {
    return { ok: false, error: SERVER_ERROR_MESSAGES[result.error] }
  }
  const { guildId, groups } = result.data
  const group = groups.find(({ channels }) =>
    channels.some((channel) => channel.id === values.channelId)
  )
  const channel = group?.channels.find(({ id }) => id === values.channelId)
  if (!group || !channel) {
    return {
      ok: false,
      field: "channelId",
      error: "This channel no longer exists. Choose another one.",
    }
  }

  const data = {
    ...values,
    guildId,
    channelName: channel.name,
    categoryName: group.category?.name ?? null,
    nextRunAt,
  }
  if (parsedId.data === null) {
    await createMessage(data)
  } else if (!(await updateMessage(parsedId.data, data))) {
    return { ok: false, error: "This message was deleted." }
  }

  refresh()
  return {
    ok: true,
    message: `Scheduled for ${formatDateTime(nextRunAt, timezone)} (${timezone})`,
  }
}

export async function deleteMessageAction(id: unknown) {
  await requireUser()

  const parsed = z.uuid().safeParse(id)
  if (parsed.success) await deleteMessage(parsed.data)
  refresh()
}
