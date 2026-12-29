"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { verifyRctfClient } from "@/lib/external-auth/rctf"
import {
  clearAllParticipantSessions,
  clearExternalAuthSettings,
  getExternalAuthSettings,
  getRctfCallbackUrl,
  saveExternalAuthSettings,
} from "@/lib/external-auth/settings"
import {
  createExternalAuthSchema,
  normalizeBaseUrl,
} from "@/lib/validations/external-auth"

type SaveResult =
  | { ok: true }
  | { ok: false; error: string; field?: "baseUrl" | "clientId" | "clientSecret" }

export async function saveExternalAuthAction(
  input: unknown
): Promise<SaveResult> {
  const user = await requireUser()
  if (!hasFeature(user, "integrations")) {
    return { ok: false, error: FORBIDDEN_MESSAGE }
  }

  const existing = await getExternalAuthSettings()
  const parsed = createExternalAuthSchema(existing.hasSecret).safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issue?.path[0]
    return {
      ok: false,
      error: issue?.message ?? "Check the form and try again.",
      field:
        field === "baseUrl" || field === "clientId" || field === "clientSecret"
          ? field
          : undefined,
    }
  }

  const saved = await saveExternalAuthSettings(parsed.data)
  if (!saved.ok) {
    return { ok: false, error: saved.error, field: "clientSecret" }
  }

  refresh()
  return { ok: true }
}

const testConnectionSchema = z.object({
  baseUrl: z
    .string()
    .trim()
    .pipe(
      z.url({
        protocol: /^https?$/,
        error: "Enter a full rCTF URL starting with https:// or http://.",
      })
    )
    .transform(normalizeBaseUrl),
  clientId: z.string().trim().min(1, "Enter the rCTF client ID."),
})

export type TestConnectionResult =
  | {
      ok: true
      clientName: string
      redirectUri: string
      redirectUriMatches: boolean
    }
  | { ok: false; error: string }

export async function testExternalAuthAction(
  input: unknown
): Promise<TestConnectionResult> {
  const user = await requireUser()
  if (!hasFeature(user, "integrations")) {
    return { ok: false, error: FORBIDDEN_MESSAGE }
  }

  const parsed = testConnectionSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Enter the rCTF URL and client ID.",
    }
  }

  return verifyRctfClient({
    baseUrl: parsed.data.baseUrl,
    clientId: parsed.data.clientId,
    expectedRedirectUri: getRctfCallbackUrl(),
  })
}

export async function clearExternalAuthAction() {
  const user = await requireUser()
  if (!hasFeature(user, "integrations")) return { error: FORBIDDEN_MESSAGE }
  await clearExternalAuthSettings()
  refresh()
}

export async function revokeParticipantSessionsAction() {
  const user = await requireUser()
  if (!hasFeature(user, "integrations")) return { error: FORBIDDEN_MESSAGE }
  await clearAllParticipantSessions()
  refresh()
}
