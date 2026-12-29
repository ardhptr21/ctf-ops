import "server-only"

import { cache } from "react"
import { eq } from "drizzle-orm"

import { db } from "@/db"
import { bot } from "@/db/schema"
import {
  listChannels,
  listRoles,
  listServers,
  type DiscordError,
} from "@/lib/bot/discord"
import { decrypt } from "@/lib/crypto"
import { getSettings } from "@/lib/settings"

type ServerError = DiscordError | "no_token" | "no_server"
type Result<T> = { ok: true; data: T } | { ok: false; error: ServerError }

export type Server = { id: string; name: string }
export type Channel = { id: string; name: string }
export type ChannelGroup = {
  category: { id: string; name: string } | null
  channels: Channel[]
}
export type Role = { id: string; name: string }

export const SERVER_ERROR_MESSAGES: Record<ServerError, string> = {
  no_token: "Save a bot token in Bot settings first.",
  no_server: "Choose a server in Bot settings first.",
  invalid_token:
    "Discord rejected the bot token. Save a new one in Bot settings.",
  not_found: "The bot can't open this server. Add the bot to it again.",
  unavailable: "Couldn't reach Discord. Try again in a moment.",
}

const TEXT = 0
const CATEGORY = 4
const ANNOUNCEMENT = 5

const getToken = cache(async () => {
  const [row] = await db
    .select({ tokenEncrypted: bot.tokenEncrypted })
    .from(bot)
    .where(eq(bot.id, 1))
  if (!row?.tokenEncrypted) return null
  try {
    return decrypt(row.tokenEncrypted)
  } catch {
    // ENCRYPTION_KEY changed, so the token has to be saved again.
    return null
  }
})

const SERVERS_CACHE_MS = 30_000
let serversCache: { token: string; expiresAt: number; servers: Server[] } | null =
  null

/** Cached briefly, because the page that shows it refreshes every few seconds. */
export async function getServers(): Promise<Result<Server[]>> {
  const token = await getToken()
  if (!token) return { ok: false, error: "no_token" }
  if (serversCache?.token === token && serversCache.expiresAt > Date.now()) {
    return { ok: true, data: serversCache.servers }
  }

  const result = await listServers(token)
  if (!result.ok) return result
  const servers = result.data.sort((a, b) => a.name.localeCompare(b.name))
  serversCache = { token, servers, expiresAt: Date.now() + SERVERS_CACHE_MS }
  return { ok: true, data: servers }
}

export async function getChannelGroups(): Promise<
  Result<{ guildId: string; groups: ChannelGroup[] }>
> {
  const [token, { guildId }] = await Promise.all([getToken(), getSettings()])
  if (!token) return { ok: false, error: "no_token" }
  if (!guildId) return { ok: false, error: "no_server" }

  const result = await listChannels(token, guildId)
  if (!result.ok) return result

  const sorted = result.data.sort((a, b) => a.position - b.position)
  const channelsByParent = new Map<string | null, Channel[]>()
  const categories: { id: string; name: string }[] = []

  for (const item of sorted) {
    if (item.type === TEXT || item.type === ANNOUNCEMENT) {
      const parentKey = item.parent_id ?? null
      const bucket = channelsByParent.get(parentKey)
      const channel = { id: item.id, name: item.name }
      if (bucket) bucket.push(channel)
      else channelsByParent.set(parentKey, [channel])
    } else if (item.type === CATEGORY) {
      categories.push({ id: item.id, name: item.name })
    }
  }

  const groups: ChannelGroup[] = []
  for (const category of [null, ...categories]) {
    const channels = channelsByParent.get(category?.id ?? null)
    if (channels?.length) groups.push({ category, channels })
  }
  return {
    ok: true,
    data: { guildId, groups },
  }
}

export async function getRoles(): Promise<Role[]> {
  const [token, { guildId }] = await Promise.all([getToken(), getSettings()])
  if (!token || !guildId) return []

  const result = await listRoles(token, guildId)
  if (!result.ok) return []
  return (
    result.data
      // The role with the ID of the server is @everyone.
      .filter(({ id, managed }) => id !== guildId && !managed)
      .sort((a, b) => b.position - a.position)
      .map(({ id, name }) => ({ id, name }))
  )
}
