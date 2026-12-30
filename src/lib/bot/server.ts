import "server-only"

import { cache } from "react"
import { eq } from "drizzle-orm"

import { db } from "@/db"
import { bot } from "@/db/schema"
import {
  getMember,
  listChannels,
  listRoles,
  listServers,
  searchMembers,
  sendChannelMessage,
  type DiscordError,
  type DiscordSendError,
  type DiscordSendFile,
  type DiscordSendPayload,
} from "@/lib/bot/discord"
import { decrypt } from "@/lib/crypto"
import {
  extractCandidateAtTokens,
  type MemberMention,
  type MentionCatalog,
} from "@/lib/mentions"
import { getSettings } from "@/lib/settings"
import { getFileBuffer, isStorageReady } from "@/storage"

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

const MEMBER_SEARCH_CACHE_MS = 20_000
const MEMBER_SEARCH_CACHE_MAX = 100
const memberSearchCache = new Map<
  string,
  { expiresAt: number; members: MemberMention[]; restricted: boolean }
>()

function toMemberMention(entry: {
  nick?: string | null
  user?: {
    id: string
    username: string
    global_name?: string | null
    bot?: boolean
  }
}): MemberMention | null {
  if (!entry.user || entry.user.bot) return null
  return {
    id: entry.user.id,
    username: entry.user.username,
    displayName: entry.nick || entry.user.global_name || entry.user.username,
  }
}

/**
 * Searches Discord server members on demand via `/members/search`, so memory
 * and latency stay constant regardless of total server member count.
 */
export async function searchGuildMembers(
  query: string,
  limit = 8
): Promise<{ members: MemberMention[]; restricted: boolean }> {
  const trimmed = query.trim()
  if (!trimmed) return { members: [], restricted: false }

  const [token, { guildId }] = await Promise.all([getToken(), getSettings()])
  if (!token || !guildId) return { members: [], restricted: false }

  const cacheKey = `${guildId}:${limit}:${trimmed.toLowerCase()}`
  const now = Date.now()
  const cached = memberSearchCache.get(cacheKey)
  if (cached && cached.expiresAt > now) {
    return { members: cached.members, restricted: cached.restricted }
  }

  const result = await searchMembers(token, guildId, trimmed, limit)
  const value = result.ok
    ? {
        members: result.data
          .map(toMemberMention)
          .filter((item): item is MemberMention => item !== null),
        restricted: false,
      }
    : {
        members: [],
        restricted: result.error === "not_found",
      }

  if (memberSearchCache.size >= MEMBER_SEARCH_CACHE_MAX) {
    const oldestKey = memberSearchCache.keys().next().value
    if (oldestKey !== undefined) memberSearchCache.delete(oldestKey)
  }
  memberSearchCache.set(cacheKey, {
    ...value,
    expiresAt: now + MEMBER_SEARCH_CACHE_MS,
  })
  return value
}

/** Fetches only the specific member IDs referenced in a saved message. */
export async function getGuildMembersByIds(
  userIds: readonly string[]
): Promise<MemberMention[]> {
  const unique = Array.from(new Set(userIds))
  if (unique.length === 0) return []

  const [token, { guildId }] = await Promise.all([getToken(), getSettings()])
  if (!token || !guildId) return []

  const results = await Promise.all(
    unique.map((userId) => getMember(token, guildId, userId))
  )
  return results
    .map((result) => (result.ok ? toMemberMention(result.data) : null))
    .filter((item): item is MemberMention => item !== null)
}

/**
 * Builds a mention catalog for the given texts without ever listing the full
 * guild member table — only searches Discord for unresolved `@handle` tokens.
 */
export async function resolveMentionCatalogForTexts(
  texts: readonly (string | null | undefined)[],
  channelGroups?: ChannelGroup[]
): Promise<MentionCatalog> {
  const [groupsResult, roles] = await Promise.all([
    channelGroups
      ? Promise.resolve({ ok: true as const, data: { groups: channelGroups } })
      : getChannelGroups(),
    getRoles(),
  ])

  const channels = groupsResult.ok
    ? groupsResult.data.groups.flatMap(({ channels: list }) => list)
    : []

  const handles = extractCandidateAtTokens(
    texts,
    roles.map(({ name }) => name)
  )
  if (handles.length === 0) {
    return { channels, roles, members: [] }
  }

  const searchResults = await Promise.all(
    handles.map((handle) => searchGuildMembers(handle, 10))
  )
  const memberById = new Map<string, MemberMention>()
  for (const { members } of searchResults) {
    for (const member of members) {
      memberById.set(member.id, member)
    }
  }

  return {
    channels,
    roles,
    members: Array.from(memberById.values()),
  }
}

const TEST_SEND_ERROR_MESSAGES: Record<DiscordSendError, string> = {
  invalid_token:
    "Discord rejected the bot token. Save a new one in Bot settings.",
  channel_not_found:
    "The test channel no longer exists. Choose another one in Bot settings.",
  missing_permission:
    "The bot isn't allowed to write in the test channel.",
  file_too_large: "The attachments are too large for this server.",
  rejected: "Discord rejected the message. Check its text and links.",
  unavailable: "Couldn't reach Discord. Try again in a moment.",
}

export type TestAttachmentRef = {
  key: string
  fileName: string
  contentType: string
}

/** Sends a non-destructive preview copy to the configured global test channel. */
export async function sendTestMessage({
  content,
  embed,
  attachments = [],
}: DiscordSendPayload & {
  attachments?: TestAttachmentRef[]
}): Promise<{ ok: true; channelName: string } | { ok: false; error: string }> {
  const [token, { guildId, testChannelId, testChannelName }] =
    await Promise.all([getToken(), getSettings()])
  if (!token) return { ok: false, error: SERVER_ERROR_MESSAGES.no_token }
  if (!guildId) return { ok: false, error: SERVER_ERROR_MESSAGES.no_server }
  if (!testChannelId) {
    return {
      ok: false,
      error: "Choose a test channel in Bot settings first.",
    }
  }

  let files: DiscordSendFile[] = []
  if (attachments.length > 0) {
    if (!isStorageReady) {
      return {
        ok: false,
        error: "Couldn't load the attached files from storage.",
      }
    }
    try {
      files = await Promise.all(
        attachments.map(async (att) => ({
          name: att.fileName,
          contentType: att.contentType,
          buffer: await getFileBuffer(att.key),
        }))
      )
    } catch (error) {
      console.error(
        "Could not load attachments for a test message:",
        error instanceof Error ? error.message : "unknown error"
      )
      return {
        ok: false,
        error: "Couldn't load the attached files from storage.",
      }
    }
  }

  const result = await sendChannelMessage(
    token,
    testChannelId,
    { content, embed },
    files
  )
  if (!result.ok) {
    return { ok: false, error: TEST_SEND_ERROR_MESSAGES[result.error] }
  }

  return { ok: true, channelName: testChannelName ?? "test-channel" }
}
