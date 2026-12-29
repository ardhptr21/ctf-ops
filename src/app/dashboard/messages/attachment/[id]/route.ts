import { notFound } from "next/navigation"
import { z } from "zod"

import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { redirectNoStore } from "@/lib/http"
import { getAttachmentLink } from "@/lib/messages"

/** Sends signed-in users to a temporary link, because the bucket is private. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/dashboard/messages/attachment/[id]">
) {
  const user = await requireUser()
  if (!hasFeature(user, "messages")) {
    return new Response("Forbidden", { status: 403 })
  }

  const id = z.uuid().safeParse((await params).id)
  const link = id.success ? await getAttachmentLink(id.data) : null
  if (!link) notFound()
  return redirectNoStore(link)
}
