import { NextResponse, type NextRequest } from "next/server"

import { env } from "@/lib/env"
import {
  exchangeRctfCode,
  fetchRctfProfile,
  RctfAuthError,
} from "@/lib/external-auth/rctf"
import {
  createParticipantSession,
  isSecureCookie,
  PARTICIPANT_COOKIE_NAME,
  PARTICIPANT_SESSION_TTL_SECONDS,
  readNextFromSignedState,
  STATE_COOKIE_NAME,
  verifySignedState,
} from "@/lib/external-auth/session"
import { getExternalAuthCredentials } from "@/lib/external-auth/settings"

function redirectWithError(errorCode: string, nextPath: string) {
  const url = new URL("/auth/rctf", env.BETTER_AUTH_URL)
  url.searchParams.set("error", errorCode)
  if (nextPath !== "/auth/rctf") url.searchParams.set("next", nextPath)
  const response = NextResponse.redirect(url)
  clearStateCookie(response)
  return response
}

function clearStateCookie(response: NextResponse) {
  response.cookies.set(STATE_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie,
    path: "/api/external-auth",
    maxAge: 0,
  })
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const stateCookie = request.cookies.get(STATE_COOKIE_NAME)?.value
  const fallbackNext = readNextFromSignedState(stateCookie)

  if (params.get("error")) return redirectWithError("cancelled", fallbackNext)

  const code = params.get("code")
  const state = params.get("state")

  const verified = verifySignedState(stateCookie, state)
  if (!verified.ok) return redirectWithError("invalid_state", fallbackNext)
  if (!code) return redirectWithError("missing_code", verified.next)

  const creds = await getExternalAuthCredentials()
  if (!creds?.enabled) return redirectWithError("disabled", verified.next)

  try {
    // Exchange code, fetch team profile, then discard the full-access rCTF token.
    const accessToken = await exchangeRctfCode({
      baseUrl: creds.baseUrl,
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      code,
    })
    const profile = await fetchRctfProfile({
      baseUrl: creds.baseUrl,
      accessToken,
    })

    const { token } = await createParticipantSession(profile)
    const response = NextResponse.redirect(
      new URL(verified.next, env.BETTER_AUTH_URL)
    )
    clearStateCookie(response)
    response.cookies.set(PARTICIPANT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureCookie,
      path: "/",
      maxAge: PARTICIPANT_SESSION_TTL_SECONDS,
    })
    return response
  } catch (error) {
    if (error instanceof RctfAuthError) {
      return redirectWithError(error.code, verified.next)
    }
    console.error("rCTF external auth callback failed:", error)
    return redirectWithError("unknown", verified.next)
  }
}
