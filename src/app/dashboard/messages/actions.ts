"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { deleteMessage } from "@/lib/messages"

export async function deleteMessageAction(id: unknown) {
  const user = await requireUser()
  if (!hasFeature(user, "messages")) return { error: FORBIDDEN_MESSAGE }

  const parsed = z.uuid().safeParse(id)
  if (parsed.success) await deleteMessage(parsed.data)
  refresh()
}
