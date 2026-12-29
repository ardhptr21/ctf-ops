"use server"

import { refresh } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import {
  clearCatcherHits,
  deleteCatcher,
  deleteCatcherHit,
  saveCatcher,
  setCatcherEnabled,
} from "@/lib/catcher"
import { catcherSchema } from "@/lib/validations/catcher"

/** Opens the trap page when it is saved. */
export async function saveCatcherAction(
  id: unknown,
  input: unknown
): Promise<{ error: string; field?: "token" }> {
  const user = await requireUser()
  if (!hasFeature(user, "catcher")) return { error: FORBIDDEN_MESSAGE }

  const parsedId = z.uuid().nullable().safeParse(id)
  const parsed = catcherSchema.safeParse(input)
  if (!parsedId.success || !parsed.success) {
    return { error: "Check the form and try again." }
  }

  const result = await saveCatcher(parsedId.data, parsed.data)
  if ("error" in result) {
    return result.error === "token_taken"
      ? { field: "token", error: "Another trap already uses this token." }
      : { error: "This trap was deleted." }
  }
  redirect(`/dashboard/catcher/${result.id}`)
}

export async function toggleCatcherAction(id: unknown, enabled: unknown) {
  const user = await requireUser()
  if (!hasFeature(user, "catcher")) return { error: FORBIDDEN_MESSAGE }

  const parsedId = z.uuid().safeParse(id)
  const parsedEnabled = z.boolean().safeParse(enabled)
  if (!parsedId.success || !parsedEnabled.success) {
    return { error: "Invalid request." }
  }

  const ok = await setCatcherEnabled(parsedId.data, parsedEnabled.data)
  if (!ok) return { error: "This trap was deleted." }
  refresh()
  return {}
}

export async function deleteCatcherAction(id: string) {
  const user = await requireUser()
  if (!hasFeature(user, "catcher")) return { error: FORBIDDEN_MESSAGE }
  if (!z.uuid().safeParse(id).success) return

  await deleteCatcher(id)
  refresh()
}

export async function deleteCatcherHitAction(id: string) {
  const user = await requireUser()
  if (!hasFeature(user, "catcher")) return { error: FORBIDDEN_MESSAGE }
  if (!z.uuid().safeParse(id).success) return

  await deleteCatcherHit(id)
  refresh()
}

export async function clearCatcherHitsAction(catcherId: string) {
  const user = await requireUser()
  if (!hasFeature(user, "catcher")) return { error: FORBIDDEN_MESSAGE }
  if (!z.uuid().safeParse(catcherId).success) return

  await clearCatcherHits(catcherId)
  refresh()
}
