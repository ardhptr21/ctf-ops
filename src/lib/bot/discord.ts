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

const memberSchema = z.object({
  nick: z.string().nullish(),
  user: z
    .object({
      id: z.string(),
      username: z.string(),
      global_name: z.string().nullish(),
      bot: z.boolean().optional(),
    })
    .optional(),
})

const membersSchema = z.array(memberSchema)

/** Searches server members by username or nickname prefix via Discord's index. */
export function searchMembers(
  token: string,
  guildId: string,
  query: string,
  limit = 8
) {
  const params = new URLSearchParams({
    query,
    limit: String(limit),
  })
  return getFromDiscord(
    token,
    `/guilds/${encodeURIComponent(guildId)}/members/search?${params.toString()}`,
    membersSchema
  )
}

/** Fetches a single server member by ID (used to humanize stored `<@id>` tags). */
export function getMember(token: string, guildId: string, userId: string) {
  return getFromDiscord(
    token,
    `/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}`,
    memberSchema
  )
}

export type DiscordSendError =
  | "invalid_token"
  | "channel_not_found"
  | "missing_permission"
  | "file_too_large"
  | "rejected"
  | "unavailable"

export type DiscordSendFile = {
  name: string
  contentType: string
  buffer: Buffer
}

export type DiscordSendPayload = {
  content: string
  embed: {
    title: string
    description: string
    url: string
    color: string
    imageUrl: string
    thumbnailUrl: string
    footer: string
  } | null
}

/** Sends a message via Discord REST API with mentions muted (used for test sends). */
export async function sendChannelMessage(
  token: string,
  channelId: string,
  { content, embed }: DiscordSendPayload,
  files: DiscordSendFile[] = []
): Promise<{ ok: true } | { ok: false; error: DiscordSendError }> {
  const payload = {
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
    allowed_mentions: { parse: [] },
    ...(files.length > 0
      ? {
          attachments: files.map((file, id) => ({
            id,
            filename: file.name,
          })),
        }
      : {}),
  }

  let body: BodyInit
  const headers: Record<string, string> = {
    Authorization: `Bot ${token}`,
    "User-Agent": "DiscordBot (self-hosted, 1.0)",
  }

  if (files.length === 0) {
    headers["Content-Type"] = "application/json"
    body = JSON.stringify(payload)
  } else {
    const formData = new FormData()
    formData.set("payload_json", JSON.stringify(payload))
    for (const [index, file] of files.entries()) {
      formData.append(
        `files[${index}]`,
        new Blob([new Uint8Array(file.buffer)], {
          type: file.contentType || "application/octet-stream",
        }),
        file.name
      )
    }
    body = formData
  }

  try {
    const response = await fetch(
      `${API_URL}/channels/${encodeURIComponent(channelId)}/messages`,
      {
        method: "POST",
        headers,
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(30_000),
      }
    )

    if (response.ok) return { ok: true }
    if (response.status === 401) return { ok: false, error: "invalid_token" }
    if (response.status === 413) return { ok: false, error: "file_too_large" }

    let code: number | undefined
    try {
      const json = (await response.json()) as { code?: number }
      code = json.code
    } catch {
      code = undefined
    }

    if (response.status === 404 || code === 10003) {
      return { ok: false, error: "channel_not_found" }
    }
    if (response.status === 403 || code === 50001 || code === 50013) {
      return { ok: false, error: "missing_permission" }
    }
    if (code === 40005) return { ok: false, error: "file_too_large" }
    if (response.status >= 400 && response.status < 500) {
      return { ok: false, error: "rejected" }
    }
    return { ok: false, error: "unavailable" }
  } catch {
    return { ok: false, error: "unavailable" }
  }
}
