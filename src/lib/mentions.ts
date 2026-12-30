export type MentionTarget = {
  id: string
  name: string
}

export type MemberMention = {
  id: string
  username: string
  displayName: string
}

export type MentionCatalog = {
  channels: readonly MentionTarget[]
  roles: readonly MentionTarget[]
  members: readonly MemberMention[]
}

const TOKEN_BOUNDARY_BEFORE = /^[\s([{"'*_~>]$/
const TOKEN_BOUNDARY_AFTER = /^(?=$|[\s.,!?;:)\]}"'*_~<])/
// Preserve code blocks, inline code, URLs, and already-resolved Discord mentions.
const PROTECTED_SEGMENT_RE =
  /(```[\s\S]*?```|`[^`\n]+`|https?:\/\/\S+|<#(?:\d{17,20})>|<@&(?:\d{17,20})>|<@!?(?:\d{17,20})>)/g

type NamedReplacement = {
  trigger: "#" | "@"
  name: string
  replacement: string
}

function buildLookup(catalog: MentionCatalog) {
  const entries: NamedReplacement[] = []
  const seenChannel = new Set<string>()
  const seenAt = new Set<string>()

  for (const ch of catalog.channels) {
    const key = ch.name.toLowerCase()
    if (!key || seenChannel.has(key)) continue
    seenChannel.add(key)
    entries.push({ trigger: "#", name: ch.name, replacement: `<#${ch.id}>` })
  }

  for (const role of catalog.roles) {
    const key = role.name.toLowerCase()
    if (!key || key === "everyone" || key === "here" || seenAt.has(key)) {
      continue
    }
    seenAt.add(key)
    entries.push({ trigger: "@", name: role.name, replacement: `<@&${role.id}>` })
  }

  // Prefer exact Discord usernames before display names when both exist.
  for (const member of catalog.members) {
    const key = member.username.toLowerCase()
    if (!key || key === "everyone" || key === "here" || seenAt.has(key)) {
      continue
    }
    seenAt.add(key)
    entries.push({
      trigger: "@",
      name: member.username,
      replacement: `<@${member.id}>`,
    })
  }
  for (const member of catalog.members) {
    const key = member.displayName.toLowerCase()
    if (!key || key === "everyone" || key === "here" || seenAt.has(key)) {
      continue
    }
    seenAt.add(key)
    entries.push({
      trigger: "@",
      name: member.displayName,
      replacement: `<@${member.id}>`,
    })
  }

  const byTrigger = {
    "#": entries
      .filter((entry) => entry.trigger === "#")
      .sort((a, b) => b.name.length - a.name.length),
    "@": entries
      .filter((entry) => entry.trigger === "@")
      .sort((a, b) => b.name.length - a.name.length),
  }

  return byTrigger
}

function replacePlainSegment(
  segment: string,
  byTrigger: ReturnType<typeof buildLookup>
) {
  if (!segment.includes("#") && !segment.includes("@")) return segment

  const parts: string[] = []
  let index = 0

  while (index < segment.length) {
    const ch = segment[index]
    if (ch !== "#" && ch !== "@") {
      parts.push(ch)
      index += 1
      continue
    }

    const prev = index === 0 ? "" : segment[index - 1]
    if (prev && !TOKEN_BOUNDARY_BEFORE.test(prev)) {
      parts.push(ch)
      index += 1
      continue
    }

    const candidates = byTrigger[ch]
    const rest = segment.slice(index + 1)
    let matched: NamedReplacement | null = null

    for (const candidate of candidates) {
      if (rest.length < candidate.name.length) continue
      const slice = rest.slice(0, candidate.name.length)
      if (slice.toLowerCase() !== candidate.name.toLowerCase()) continue
      const after = rest.slice(candidate.name.length)
      if (TOKEN_BOUNDARY_AFTER.test(after)) {
        matched = candidate
        break
      }
    }

    if (matched) {
      parts.push(matched.replacement)
      index += 1 + matched.name.length
    } else {
      parts.push(ch)
      index += 1
    }
  }

  return parts.join("")
}

/**
 * Converts plain `#channel`, `@role`, and `@user` mentions into Discord's raw
 * `<#id>`, `<@&id>`, and `<@id>` syntax while leaving code blocks, URLs, and
 * email addresses untouched.
 */
export function resolveMentions(text: string, catalog: MentionCatalog): string {
  if (!text || (!text.includes("#") && !text.includes("@"))) return text
  if (
    catalog.channels.length === 0 &&
    catalog.roles.length === 0 &&
    catalog.members.length === 0
  ) {
    return text
  }

  const byTrigger = buildLookup(catalog)
  return text
    .split(PROTECTED_SEGMENT_RE)
    .map((segment, idx) =>
      idx % 2 === 1 ? segment : replacePlainSegment(segment, byTrigger)
    )
    .join("")
}

/**
 * Converts stored `<#id>`, `<@&id>`, and `<@id>` mentions back into readable
 * `#channel`, `@role`, and `@username` labels for editing.
 */
export function humanizeMentions(
  text: string,
  catalog: MentionCatalog
): string {
  if (!text || !text.includes("<")) return text

  const channelMap = new Map(catalog.channels.map((c) => [c.id, c.name]))
  const roleMap = new Map(catalog.roles.map((r) => [r.id, r.name]))
  const memberMap = new Map(catalog.members.map((m) => [m.id, m.username]))

  return text
    .split(/(```[\s\S]*?```|`[^`\n]+`)/g)
    .map((segment, idx) => {
      if (idx % 2 === 1) return segment
      return segment
        .replace(/<#(\d{17,20})>/g, (raw, id: string) => {
          const name = channelMap.get(id)
          return name ? `#${name}` : raw
        })
        .replace(/<@&(\d{17,20})>/g, (raw, id: string) => {
          const name = roleMap.get(id)
          return name ? `@${name}` : raw
        })
        .replace(/<@!?(\d{17,20})>/g, (raw, id: string) => {
          const name = memberMap.get(id)
          return name ? `@${name}` : raw
        })
    })
    .join("")
}

/** Collapses whitespace and truncates long Discord messages for compact lists. */
export function excerptMessage(text: string, maxLength = 90): string {
  const cleaned = text
    .replace(/<@&\d{17,20}>/g, "@role")
    .replace(/<@!?\d{17,20}>/g, "@user")
    .replace(/<#\d{17,20}>/g, "#channel")
    .replace(/\s+/g, " ")
    .trim()
  if (cleaned.length <= maxLength) return cleaned
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`
}

const USER_ID_TAG_RE = /<@!?(\d{17,20})>/g
const CANDIDATE_AT_TOKEN_RE =
  /(?:^|[\s([{"'*_~>])@([a-zA-Z0-9._-]{2,32})(?=$|[\s.,!?;:)\]}"'*_~<])/g
const MAX_LOOKUP_TOKENS = 15

/** Extracts unique Discord user IDs from stored `<@id>` mentions (outside code). */
export function extractUserMentionIds(
  texts: readonly (string | null | undefined)[]
): string[] {
  const ids = new Set<string>()
  for (const text of texts) {
    if (!text || !text.includes("<@")) continue
    const segments = text.split(/(```[\s\S]*?```|`[^`\n]+`)/g)
    for (let idx = 0; idx < segments.length; idx += 2) {
      for (const match of segments[idx]!.matchAll(USER_ID_TAG_RE)) {
        ids.add(match[1]!)
        if (ids.size >= MAX_LOOKUP_TOKENS) return Array.from(ids)
      }
    }
  }
  return Array.from(ids)
}

/**
 * Extracts unique unresolved `@handle` tokens from message text so the server
 * only searches Discord for handles actually typed (excluding roles, emails,
 * URLs, code blocks, and `@everyone`/`@here`).
 */
export function extractCandidateAtTokens(
  texts: readonly (string | null | undefined)[],
  roleNames: readonly string[] = []
): string[] {
  const ignored = new Set<string>([
    "everyone",
    "here",
    ...roleNames.map((name) => name.toLowerCase()),
  ])
  const tokens = new Set<string>()

  for (const text of texts) {
    if (!text || !text.includes("@")) continue
    const segments = text.split(PROTECTED_SEGMENT_RE)
    for (let idx = 0; idx < segments.length; idx += 2) {
      for (const match of segments[idx]!.matchAll(CANDIDATE_AT_TOKEN_RE)) {
        const handle = match[1]!
        const lower = handle.toLowerCase()
        if (ignored.has(lower)) continue
        tokens.add(handle)
        if (tokens.size >= MAX_LOOKUP_TOKENS) return Array.from(tokens)
      }
    }
  }

  return Array.from(tokens)
}
