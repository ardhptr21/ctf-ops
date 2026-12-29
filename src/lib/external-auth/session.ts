import "server-only"

import {
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from "node:crypto"
import { cache } from "react"
import { cookies } from "next/headers"
import { and, eq, gt, lt, sql } from "drizzle-orm"

import { db } from "@/db"
import { participantSessions } from "@/db/schema"
import { env } from "@/lib/env"
import type { RctfProfile } from "@/lib/external-auth/rctf"

export const PARTICIPANT_COOKIE_NAME = "ctfops_participant"
export const STATE_COOKIE_NAME = "ctfops_ext_state"

export const PARTICIPANT_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60
export const STATE_TTL_SECONDS = 15 * 60

export const isSecureCookie = new URL(env.BETTER_AUTH_URL).protocol === "https:"

const stateSigningKey = Buffer.from(
  hkdfSync(
    "sha256",
    env.ENCRYPTION_KEY,
    "",
    "ctf-ops:external-auth-state:v1",
    32
  )
)

export type ParticipantSession = {
  id: string
  provider: "rctf"
  externalUserId: string
  teamName: string
  email: string
  division: string | null
  expiresAt: Date
  createdAt: Date
}

export function sanitizeNextPath(raw: string | null | undefined) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/auth/rctf"
  if (raw.includes("\\") || raw.startsWith("/api/")) return "/auth/rctf"
  return raw
}

export function getRctfSignInUrl(nextPath = "/auth/rctf") {
  const safeNext = sanitizeNextPath(nextPath)
  const params = new URLSearchParams({ next: safeNext })
  return `/api/external-auth/rctf/start?${params.toString()}`
}

export function createSignedState(nextPath: string) {
  const state = randomBytes(24).toString("base64url")
  const payload = Buffer.from(
    JSON.stringify({
      state,
      next: sanitizeNextPath(nextPath),
      exp: Date.now() + STATE_TTL_SECONDS * 1000,
    })
  ).toString("base64url")
  const signature = sign(payload)
  return { state, cookieValue: `${payload}.${signature}` }
}

export function verifySignedState(
  cookieValue: string | undefined,
  returnedState: string | null
): { ok: true; next: string } | { ok: false } {
  const parsed = decodeSignedState(cookieValue)
  if (!parsed || !returnedState || Date.now() > parsed.exp) {
    return { ok: false }
  }

  const stateBuf = Buffer.from(parsed.state)
  const returnedBuf = Buffer.from(returnedState)
  if (
    stateBuf.length !== returnedBuf.length ||
    !timingSafeEqual(stateBuf, returnedBuf)
  ) {
    return { ok: false }
  }

  return { ok: true, next: parsed.next }
}

/** Reads the verified `next` path even if state expired or failed, to preserve it on retry. */
export function readNextFromSignedState(cookieValue: string | undefined) {
  return decodeSignedState(cookieValue)?.next ?? "/auth/rctf"
}

function decodeSignedState(
  cookieValue: string | undefined
): { state: string; next: string; exp: number } | null {
  if (!cookieValue) return null
  const dot = cookieValue.lastIndexOf(".")
  if (dot <= 0) return null

  const payload = cookieValue.slice(0, dot)
  const signature = cookieValue.slice(dot + 1)
  const expectedSig = sign(payload)

  const sigBuf = Buffer.from(signature)
  const expectedBuf = Buffer.from(expectedSig)
  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null
  }

  let parsed: { state?: unknown; next?: unknown; exp?: unknown }
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))
  } catch {
    return null
  }

  if (typeof parsed.state !== "string" || typeof parsed.exp !== "number") {
    return null
  }

  return {
    state: parsed.state,
    next: sanitizeNextPath(
      typeof parsed.next === "string" ? parsed.next : null
    ),
    exp: parsed.exp,
  }
}

export async function createParticipantSession(profile: RctfProfile) {
  const token = randomBytes(32).toString("base64url")
  const tokenHash = hashToken(token)
  const now = new Date()
  const expiresAt = new Date(
    now.getTime() + PARTICIPANT_SESSION_TTL_SECONDS * 1000
  )

  await db
    .delete(participantSessions)
    .where(lt(participantSessions.expiresAt, now))

  await db.insert(participantSessions).values({
    tokenHash,
    provider: "rctf",
    externalUserId: profile.externalUserId,
    teamName: profile.teamName,
    email: profile.email,
    division: profile.division,
    expiresAt,
  })

  return { token, expiresAt }
}

/** Reads the isolated participant session cookie (never touches Better Auth). */
export const getParticipantSession = cache(
  async (): Promise<ParticipantSession | null> => {
    const cookieStore = await cookies()
    const rawToken = cookieStore.get(PARTICIPANT_COOKIE_NAME)?.value
    if (!rawToken) return null

    const [session] = await db
      .select({
        id: participantSessions.id,
        provider: participantSessions.provider,
        externalUserId: participantSessions.externalUserId,
        teamName: participantSessions.teamName,
        email: participantSessions.email,
        division: participantSessions.division,
        expiresAt: participantSessions.expiresAt,
        createdAt: participantSessions.createdAt,
      })
      .from(participantSessions)
      .where(
        and(
          eq(participantSessions.tokenHash, hashToken(rawToken)),
          gt(participantSessions.expiresAt, sql`now()`)
        )
      )

    return session ?? null
  }
)

export async function revokeParticipantSession(rawToken: string) {
  await db
    .delete(participantSessions)
    .where(eq(participantSessions.tokenHash, hashToken(rawToken)))
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

function sign(payload: string) {
  return createHmac("sha256", stateSigningKey)
    .update(payload)
    .digest("base64url")
}
