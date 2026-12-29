import "server-only"

import { z } from "zod"

const API_URL = "https://discord.com/api/v10"

export type DiscordError = "invalid_token" | "not_found" | "unavailable"
type DiscordResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: DiscordError }

async function getFromDiscord<T>(
  token: string,
  path: string,
  schema: z.ZodType<T>
): Promise<DiscordResult<T>> {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: {
        Authorization: `Bot ${token}`,
        // Discord requires this format from bots.
        "User-Agent": "DiscordBot (self-hosted, 1.0)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    })
    if (response.status === 401) return { ok: false, error: "invalid_token" }
    if (response.status === 403 || response.status === 404) {
      return { ok: false, error: "not_found" }
    }
    if (!response.ok) return { ok: false, error: "unavailable" }
    return { ok: true, data: schema.parse(await response.json()) }
  } catch {
    return { ok: false, error: "unavailable" }
  }
}

const applicationSchema = z.object({
  id: z.string(),
  bot: z.object({ username: z.string() }),
})

export function lookupBot(token: string) {
  return getFromDiscord(token, "/applications/@me", applicationSchema)
}

const serversSchema = z.array(z.object({ id: z.string(), name: z.string() }))

export function listServers(token: string) {
  return getFromDiscord(token, "/users/@me/guilds", serversSchema)
}

const channelsSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    type: z.number(),
    position: z.number(),
    parent_id: z.string().nullish(),
  })
)

export function listChannels(token: string, guildId: string) {
  return getFromDiscord(
    token,
    `/guilds/${encodeURIComponent(guildId)}/channels`,
    channelsSchema
  )
}

const rolesSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    position: z.number(),
    managed: z.boolean(),
  })
)

export function listRoles(token: string, guildId: string) {
  return getFromDiscord(
    token,
    `/guilds/${encodeURIComponent(guildId)}/roles`,
    rolesSchema
  )
}
