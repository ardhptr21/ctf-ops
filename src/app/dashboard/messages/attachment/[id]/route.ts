import { notFound, redirect } from "next/navigation"
import { z } from "zod"

import { requireUser } from "@/lib/auth/session"
import { getAttachmentLink } from "@/lib/messages"

/** Sends signed-in users to a temporary link, because the bucket is private. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/dashboard/messages/attachment/[id]">
) {
  await requireUser()

  const id = z.uuid().safeParse((await params).id)
  const link = id.success ? await getAttachmentLink(id.data) : null
  if (!link) notFound()
  redirect(link)
}
