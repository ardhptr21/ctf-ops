"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { isTimeZone } from "@/lib/schedule"
import { saveTimezone } from "@/lib/settings"

export async function saveTimezoneAction(
  input: unknown
): Promise<{ error?: string }> {
  const user = await requireUser()
  if (!hasFeature(user, "settings")) return { error: FORBIDDEN_MESSAGE }

  const timezone = z.string().max(64).refine(isTimeZone).safeParse(input)
  if (!timezone.success) return { error: "Choose a timezone from the list." }

  await saveTimezone(timezone.data)
  refresh()
  return {}
}
