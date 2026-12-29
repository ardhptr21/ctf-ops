import { NextResponse, type NextRequest } from "next/server"

import { env } from "@/lib/env"
import {
  isSecureCookie,
  PARTICIPANT_COOKIE_NAME,
  revokeParticipantSession,
} from "@/lib/external-auth/session"

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin")
  if (origin && origin !== new URL(env.BETTER_AUTH_URL).origin) {
    return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 })
  }

  const rawToken = request.cookies.get(PARTICIPANT_COOKIE_NAME)?.value
  if (rawToken) await revokeParticipantSession(rawToken)

  const response = NextResponse.json({ ok: true })
  response.cookies.set(PARTICIPANT_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie,
    path: "/",
    maxAge: 0,
  })
  return response
}
