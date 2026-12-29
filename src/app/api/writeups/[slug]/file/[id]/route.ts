import { notFound } from "next/navigation"
import { z } from "zod"

import { getParticipantSession } from "@/lib/external-auth/session"
import { redirectNoStore } from "@/lib/http"
import { getFormBySlug, getParticipantSubmissionLink } from "@/lib/writeups"

/** Lets a signed-in participant open their own submitted PDF via a temporary link. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/writeups/[slug]/file/[id]">
) {
  const { slug, id } = await params
  const form = await getFormBySlug(slug)
  if (!form?.requireAuth) notFound()

  const participant = await getParticipantSession()
  if (!participant) {
    return Response.json(
      { error: "Sign in with rCTF to view your submissions." },
      { status: 401 }
    )
  }

  const parsedId = z.uuid().safeParse(id)
  const link = parsedId.success
    ? await getParticipantSubmissionLink(
        form.id,
        parsedId.data,
        participant.externalUserId
      )
    : null
  if (!link) notFound()

  return redirectNoStore(link)
}
