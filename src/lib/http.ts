import "server-only"

import { env } from "@/lib/env"

const CANONICAL_ORIGIN = new URL(env.BETTER_AUTH_URL).origin

export function isSameOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")
  if (secFetchSite === "cross-site") return false

  const origin = request.headers.get("origin")
  if (origin && origin !== CANONICAL_ORIGIN) return false

  return true
}

export function redirectNoStore(url: string): Response {
  return new Response(null, {
    status: 307,
    headers: { location: url, "cache-control": "no-store" },
  })
}
