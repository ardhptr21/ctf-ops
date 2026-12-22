"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { requireUser } from "@/lib/auth/session"
import { isTimeZone } from "@/lib/schedule"
import { saveTimezone } from "@/lib/settings"

export async function saveTimezoneAction(
  input: unknown
): Promise<{ error?: string }> {
  await requireUser()

  const timezone = z.string().max(64).refine(isTimeZone).safeParse(input)
  if (!timezone.success) return { error: "Choose a timezone from the list." }

  await saveTimezone(timezone.data)
  refresh()
  return {}
}
