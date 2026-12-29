import { getIP } from "better-auth/api"

import { auth } from "@/lib/auth"
import { getParticipantSession } from "@/lib/external-auth/session"
import { getExternalAuthSettings } from "@/lib/external-auth/settings"
import { isSameOrigin } from "@/lib/http"
import { PdfError } from "@/lib/pdf"
import { allowAttempt } from "@/lib/rate-limit"
import { submissionSchema } from "@/lib/validations/writeup"
import {
  getFormBySlug,
  getFormState,
  submitWriteup,
  VersionLimitError,
} from "@/lib/writeups"
import { isStorageReady } from "@/storage"

// Several teams can share one address, for example at an on-site CTF.
const MAX_ATTEMPTS = 20
const ATTEMPTS_WINDOW_MS = 10 * 60_000

/**
 * Public (or participant-authenticated when `form.requireAuth` is on). The body
 * is the PDF itself, so it goes straight to storage without buffering in memory.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/writeups/[slug]">
) {
  const form = await getFormBySlug((await params).slug)
  if (!form) return fail(404, "This form doesn't exist.")

  const state = getFormState(form)
  if (state === "upcoming") return fail(403, "Submissions aren't open yet.")
  if (state === "closed") return fail(403, "Submissions are closed.")
  if (!isStorageReady) return fail(503, "Uploads aren't available right now.")
  if (!request.body) return fail(400, "Check the form and try again.")

  let submitter: {
    team: string
    email: string
    externalUserId: string | null
  }
  if (form.requireAuth) {
    if (!isSameOrigin(request)) return fail(403, "Forbidden.")

    const [externalAuth, participant] = await Promise.all([
      getExternalAuthSettings(),
      getParticipantSession(),
    ])
    if (!externalAuth.enabled) {
      return fail(503, "rCTF sign-in isn't available right now.")
    }
    if (!participant) {
      return fail(401, "Sign in with rCTF to submit a writeup.")
    }

    submitter = {
      team: participant.teamName,
      email: participant.email,
      externalUserId: participant.externalUserId,
    }
  } else {
    const values = submissionSchema.safeParse({
      team: readHeader(request, "x-team-name"),
      email: readHeader(request, "x-email"),
    })
    if (!values.success) return fail(400, "Check the form and try again.")
    submitter = { ...values.data, externalUserId: null }
  }

  const ip = getIP(request, auth.options) ?? "unknown"
  if (!allowAttempt(`writeup:${ip}`, MAX_ATTEMPTS, ATTEMPTS_WINDOW_MS)) {
    return fail(429, "Too many uploads. Wait 10 minutes, then try again.")
  }

  const contentLength = Number(request.headers.get("content-length"))
  if (
    Number.isFinite(contentLength) &&
    contentLength > form.maxFileMb * 1024 * 1024
  ) {
    return fail(413, `The file is larger than ${form.maxFileMb} MB.`)
  }

  try {
    await submitWriteup(form, submitter, request.body)
  } catch (error) {
    if (error instanceof VersionLimitError) {
      return fail(
        409,
        error.maxVersions === 1
          ? "You already submitted a writeup for this form."
          : `You've reached the limit of ${error.maxVersions} versions.`
      )
    }
    if (error instanceof PdfError) {
      return error.reason === "too_large"
        ? fail(413, `The file is larger than ${form.maxFileMb} MB.`)
        : fail(415, "This file isn't a PDF.")
    }
    if (!request.signal.aborted) console.error("Writeup upload failed:", error)
    return fail(500, "The upload failed. Try again.")
  }
  return Response.json({ ok: true }, { status: 201 })
}

function fail(status: number, error: string) {
  return Response.json({ error }, { status })
}

function readHeader(request: Request, name: string) {
  try {
    return decodeURIComponent(request.headers.get(name) ?? "")
  } catch {
    return ""
  }
}
