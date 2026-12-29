import { NextResponse, type NextRequest } from "next/server"

import { isSameOrigin } from "@/lib/http"
import {
  isSecureCookie,
  PARTICIPANT_COOKIE_NAME,
  revokeParticipantSession,
} from "@/lib/external-auth/session"

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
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
