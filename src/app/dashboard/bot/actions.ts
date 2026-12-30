"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { lookupBot } from "@/lib/bot/discord"
import {
  getChannelGroups,
  getServers,
  SERVER_ERROR_MESSAGES,
} from "@/lib/bot/server"
import { saveBotToken, setBotEnabled } from "@/lib/bot/settings"
import { saveGuildId, saveTestChannel } from "@/lib/settings"
import { botTokenSchema } from "@/lib/validations/bot"

type ActionResult = { error?: string }

export async function saveBotTokenAction(
  input: unknown
): Promise<ActionResult> {
  const user = await requireUser()
  if (!hasFeature(user, "bot")) return { error: FORBIDDEN_MESSAGE }

  const parsed = botTokenSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  const { token } = parsed.data

  const result = await lookupBot(token)
  if (!result.ok) {
    return {
      error:
        result.error === "invalid_token"
          ? "Discord rejected this token. Reset it in the Developer Portal and paste the new one."
          : "Couldn't reach Discord to check the token. Try again in a moment.",
    }
  }

  try {
    await saveBotToken({
      token,
      applicationId: result.data.id,
      name: result.data.bot.username,
    })
  } catch {
    // Don't log the error itself: it can contain the query parameters.
    console.error("Failed to save the bot token")
    return { error: "Couldn't save the token. Try again." }
  }

  refresh()
  return {}
}

export async function setBotEnabledAction(
  input: unknown
): Promise<ActionResult> {
  const user = await requireUser()
  if (!hasFeature(user, "bot")) return { error: FORBIDDEN_MESSAGE }

  const enabled = z.boolean().safeParse(input)
  if (!enabled.success) return { error: "Couldn't change the bot. Try again." }

  const updated = await setBotEnabled(enabled.data)
  if (!updated) return { error: "Save a bot token first." }

  refresh()
  return {}
}

export async function saveServerAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser()
  if (!hasFeature(user, "bot")) return { error: FORBIDDEN_MESSAGE }

  const servers = await getServers()
  if (!servers.ok) return { error: SERVER_ERROR_MESSAGES[servers.error] }
  const server = servers.data.find(({ id }) => id === input)
  if (!server) return { error: "Choose a server the bot was added to." }

  await saveGuildId(server.id)
  refresh()
  return {}
}

export async function saveTestChannelAction(
  input: unknown
): Promise<ActionResult> {
  const user = await requireUser()
  if (!hasFeature(user, "bot")) return { error: FORBIDDEN_MESSAGE }

  if (input === null || input === "") {
    await saveTestChannel(null)
    refresh()
    return {}
  }

  const parsed = z.string().regex(/^\d{17,20}$/).safeParse(input)
  if (!parsed.success) return { error: "Choose a valid channel." }

  const result = await getChannelGroups()
  if (!result.ok) return { error: SERVER_ERROR_MESSAGES[result.error] }
  const channel = result.data.groups
    .flatMap(({ channels }) => channels)
    .find(({ id }) => id === parsed.data)
  if (!channel) {
    return { error: "This channel isn't in the selected server." }
  }

  await saveTestChannel(channel)
  refresh()
  return {}
}
