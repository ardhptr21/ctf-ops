import { getIP } from "better-auth/api"

import { auth } from "@/lib/auth"
import { getCatcherByToken, recordCatcherHit } from "@/lib/catcher"
import { allowAttempt } from "@/lib/rate-limit"
import { MAX_HIT_BODY_BYTES } from "@/lib/validations/catcher"

// Per-trap, per-IP write limit so a looping agent can't flood Postgres.
const MAX_HITS_PER_WINDOW = 60
const HITS_WINDOW_MS = 60_000

const MAX_HEADERS = 32
const MAX_HEADER_VALUE = 512
const MAX_HEADERS_TOTAL = 4096

// Strip auth headers so testing a link from a signed-in browser never logs a session.
const BLOCKED_HEADERS = new Set([
  "cookie",
  "set-cookie",
  "authorization",
  "proxy-authorization",
])

const NULL_BODY_STATUSES = new Set([204, 205, 304])

type CatcherRouteContext = RouteContext<"/c/[...slug]">

async function handleCatcher(request: Request, { params }: CatcherRouteContext) {
  const { slug } = await params
  const [token, ...rest] = slug
  const catcher = token ? await getCatcherByToken(token) : null

  if (!catcher || !catcher.enabled) {
    return new Response(request.method === "HEAD" ? null : "Not Found", {
      status: 404,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "x-content-type-options": "nosniff",
        "cache-control": "no-store",
      },
    })
  }

  const ip = stripNulls(getIP(request, auth.options) ?? "unknown").slice(0, 128)
  const shouldLog = allowAttempt(
    `catcher:${catcher.id}:${ip}`,
    MAX_HITS_PER_WINDOW,
    HITS_WINDOW_MS
  )

  if (shouldLog) {
    const url = new URL(request.url)
    const path = rest.length > 0 ? stripNulls(`/${rest.join("/")}`).slice(0, 512) : ""
    const query = stripNulls(url.search).slice(0, 2048)
    const userAgent = stripNulls(request.headers.get("user-agent") ?? "").slice(
      0,
      512
    )
    const headers = sanitizeHeaders(request.headers)
    const { body, truncated } = await readCappedBody(request)

    try {
      await recordCatcherHit({
        catcherId: catcher.id,
        method: request.method.toUpperCase().slice(0, 16),
        ip,
        path,
        query,
        userAgent,
        headers,
        body,
        bodyTruncated: truncated,
      })
    } catch (error) {
      console.error("Could not record a catcher hit:", error)
    }
  }

  const isNullBody =
    request.method === "HEAD" || NULL_BODY_STATUSES.has(catcher.responseStatus)
  return new Response(isNullBody ? null : catcher.responseBody, {
    status: catcher.responseStatus,
    headers: {
      "content-type": `${catcher.responseContentType}; charset=utf-8`,
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
    },
  })
}

export const GET = handleCatcher
export const POST = handleCatcher
export const PUT = handleCatcher
export const PATCH = handleCatcher
export const DELETE = handleCatcher
export const HEAD = handleCatcher
export const OPTIONS = handleCatcher

function sanitizeHeaders(rawHeaders: Headers) {
  const result: Record<string, string> = {}
  let count = 0
  let totalChars = 0

  for (const [rawKey, rawValue] of rawHeaders.entries()) {
    const key = rawKey.toLowerCase()
    if (BLOCKED_HEADERS.has(key)) continue
    if (count >= MAX_HEADERS) break

    const value = stripNulls(rawValue).slice(0, MAX_HEADER_VALUE)
    if (totalChars + key.length + value.length > MAX_HEADERS_TOTAL) break

    result[key] = value
    count += 1
    totalChars += key.length + value.length
  }
  return result
}

async function readCappedBody(
  request: Request
): Promise<{ body: string; truncated: boolean }> {
  if (request.method === "GET" || request.method === "HEAD" || !request.body) {
    return { body: "", truncated: false }
  }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  let truncated = false

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.byteLength === 0) continue

      const remaining = MAX_HIT_BODY_BYTES - total
      if (value.byteLength > remaining) {
        if (remaining > 0) chunks.push(value.subarray(0, remaining))
        truncated = true
        await reader.cancel().catch(() => {})
        break
      }

      chunks.push(value)
      total += value.byteLength
    }
  } catch {
    // Client aborted mid-body; keep whatever arrived so far.
  } finally {
    reader.releaseLock()
  }

  if (chunks.length === 0) return { body: "", truncated }
  const merged = new Uint8Array(chunks.reduce((sum, c) => sum + c.byteLength, 0))
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }

  const decoded = new TextDecoder("utf-8", { fatal: false }).decode(merged)
  return { body: stripNulls(decoded), truncated }
}

/** PostgreSQL text columns reject NUL bytes. */
function stripNulls(value: string) {
  return value.replaceAll("\0", "")
}
