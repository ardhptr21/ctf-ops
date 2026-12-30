import "server-only"

import { getParticipantSession } from "@/lib/external-auth/session"
import { getExternalAuthSettings } from "@/lib/external-auth/settings"
import { isSameOrigin } from "@/lib/http"
import { submissionSchema } from "@/lib/validations/writeup"
import type { WriteupForm } from "@/lib/writeups"

export type ResolvedSubmitter = {
  team: string
  email: string
  externalUserId: string | null
}

type ResolveResult =
  | { ok: true; submitter: ResolvedSubmitter }
  | { ok: false; response: Response }

export async function resolveWriteupSubmitter(
  request: Request,
  form: WriteupForm,
  body: Record<string, unknown>
): Promise<ResolveResult> {
  if (form.requireAuth) {
    if (!isSameOrigin(request)) {
      return { ok: false, response: failWriteup(403, "Forbidden.") }
    }

    const [externalAuth, participant] = await Promise.all([
      getExternalAuthSettings(),
      getParticipantSession(),
    ])
    if (!externalAuth.enabled) {
      return {
        ok: false,
        response: failWriteup(503, "rCTF sign-in isn't available right now."),
      }
    }
    if (!participant) {
      return {
        ok: false,
        response: failWriteup(401, "Sign in with rCTF to submit a writeup."),
      }
    }

    return {
      ok: true,
      submitter: {
        team: participant.teamName,
        email: participant.email,
        externalUserId: participant.externalUserId,
      },
    }
  }

  const values = submissionSchema.safeParse({
    team: body.team,
    email: body.email,
  })
  if (!values.success) {
    return {
      ok: false,
      response: failWriteup(400, "Check the form and try again."),
    }
  }
  return {
    ok: true,
    submitter: { ...values.data, externalUserId: null },
  }
}

export function failWriteup(status: number, error: string) {
  return Response.json({ error }, { status })
}
