"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { requireUser } from "@/lib/auth/session"
import { deleteMessage } from "@/lib/messages"

export async function deleteMessageAction(id: unknown) {
  await requireUser()

  const parsed = z.uuid().safeParse(id)
  if (parsed.success) await deleteMessage(parsed.data)
  refresh()
}
