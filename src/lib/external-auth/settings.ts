import "server-only"

import { eq, gt, sql } from "drizzle-orm"

import { db } from "@/db"
import { externalAuth, participantSessions } from "@/db/schema"
import { decrypt, encrypt } from "@/lib/crypto"
import { env } from "@/lib/env"
import type { ExternalAuthValues } from "@/lib/validations/external-auth"

export type ExternalAuthSettings = {
  provider: "rctf"
  enabled: boolean
  baseUrl: string
  clientId: string
  hasSecret: boolean
  isConfigured: boolean
  activeSessions: number
}

export type ExternalAuthCredentials = {
  enabled: boolean
  baseUrl: string
  clientId: string
  clientSecret: string
}

export function getRctfCallbackUrl() {
  return new URL(
    "/api/external-auth/rctf/callback",
    env.BETTER_AUTH_URL
  ).toString()
}

export async function getExternalAuthSettings(): Promise<ExternalAuthSettings> {
  const [[row], [sessionCount]] = await Promise.all([
    db.select().from(externalAuth).where(eq(externalAuth.id, 1)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(participantSessions)
      .where(gt(participantSessions.expiresAt, sql`now()`)),
  ])

  const baseUrl = row?.baseUrl ?? ""
  const clientId = row?.clientId ?? ""
  const hasSecret = Boolean(row?.clientSecretEncrypted)
  const isConfigured = Boolean(baseUrl && clientId && hasSecret)

  return {
    provider: "rctf",
    enabled: Boolean(row?.enabled && isConfigured),
    baseUrl,
    clientId,
    hasSecret,
    isConfigured,
    activeSessions: sessionCount?.count ?? 0,
  }
}

export async function getExternalAuthCredentials(): Promise<ExternalAuthCredentials | null> {
  const [row] = await db
    .select()
    .from(externalAuth)
    .where(eq(externalAuth.id, 1))
  if (!row?.baseUrl || !row.clientId || !row.clientSecretEncrypted) return null

  let clientSecret: string
  try {
    clientSecret = decrypt(row.clientSecretEncrypted)
  } catch {
    return null
  }

  return {
    enabled: row.enabled,
    baseUrl: row.baseUrl,
    clientId: row.clientId,
    clientSecret,
  }
}

export async function saveExternalAuthSettings(
  values: ExternalAuthValues
): Promise<{ ok: true } | { ok: false; error: string }> {
  const [existing] = await db
    .select({ clientSecretEncrypted: externalAuth.clientSecretEncrypted })
    .from(externalAuth)
    .where(eq(externalAuth.id, 1))

  const clientSecretEncrypted = values.clientSecret
    ? encrypt(values.clientSecret)
    : existing?.clientSecretEncrypted ?? null

  if (!clientSecretEncrypted) {
    return { ok: false, error: "Enter the rCTF client secret." }
  }

  await db
    .insert(externalAuth)
    .values({
      id: 1,
      provider: "rctf",
      enabled: values.enabled,
      baseUrl: values.baseUrl,
      clientId: values.clientId,
      clientSecretEncrypted,
    })
    .onConflictDoUpdate({
      target: externalAuth.id,
      set: {
        enabled: values.enabled,
        baseUrl: values.baseUrl,
        clientId: values.clientId,
        clientSecretEncrypted,
      },
    })

  return { ok: true }
}

export async function clearExternalAuthSettings() {
  await db.transaction(async (tx) => {
    await tx.delete(participantSessions)
    await tx
      .insert(externalAuth)
      .values({
        id: 1,
        provider: "rctf",
        enabled: false,
        baseUrl: null,
        clientId: null,
        clientSecretEncrypted: null,
      })
      .onConflictDoUpdate({
        target: externalAuth.id,
        set: {
          enabled: false,
          baseUrl: null,
          clientId: null,
          clientSecretEncrypted: null,
        },
      })
  })
}

export async function clearAllParticipantSessions() {
  await db.delete(participantSessions)
}
