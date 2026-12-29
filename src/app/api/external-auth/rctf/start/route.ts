import { NextResponse, type NextRequest } from "next/server"

import { env } from "@/lib/env"
import { buildRctfAuthorizeUrl } from "@/lib/external-auth/rctf"
import {
  createSignedState,
  isSecureCookie,
  sanitizeNextPath,
  STATE_COOKIE_NAME,
  STATE_TTL_SECONDS,
} from "@/lib/external-auth/session"
import {
  getExternalAuthCredentials,
  getRctfCallbackUrl,
} from "@/lib/external-auth/settings"

export async function GET(request: NextRequest) {
  const next = sanitizeNextPath(request.nextUrl.searchParams.get("next"))

  // Keep state cookies on the canonical host that `/callback` receives
  // (e.g. avoids losing cookies between 127.0.0.1 and localhost in dev).
  const canonical = new URL(env.BETTER_AUTH_URL)
  const requestHost = request.headers.get("host")
  if (requestHost && requestHost !== canonical.host) {
    const target = new URL("/api/external-auth/rctf/start", canonical)
    target.searchParams.set("next", next)
    return NextResponse.redirect(target)
  }

  const creds = await getExternalAuthCredentials()

  if (!creds?.enabled) {
    const errorUrl = new URL("/auth/rctf", canonical)
    errorUrl.searchParams.set("error", "disabled")
    if (next !== "/auth/rctf") errorUrl.searchParams.set("next", next)
    return NextResponse.redirect(errorUrl)
  }

  const { state, cookieValue } = createSignedState(next)
  const authorizeUrl = buildRctfAuthorizeUrl({
    baseUrl: creds.baseUrl,
    clientId: creds.clientId,
    redirectUri: getRctfCallbackUrl(),
    state,
  })

  const response = NextResponse.redirect(authorizeUrl)
  response.cookies.set(STATE_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie,
    path: "/api/external-auth",
    maxAge: STATE_TTL_SECONDS,
  })
  return response
}
