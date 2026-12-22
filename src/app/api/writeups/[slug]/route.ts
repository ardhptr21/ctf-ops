import { getIP } from "better-auth/api"

import { auth } from "@/lib/auth"
import { PdfError } from "@/lib/pdf"
import { allowAttempt } from "@/lib/rate-limit"
import { submissionSchema } from "@/lib/validations/writeup"
import { getFormBySlug, getFormState, submitWriteup } from "@/lib/writeups"
import { isStorageReady } from "@/storage"

// Several teams can share one address, for example at an on-site CTF.
const MAX_ATTEMPTS = 20
const ATTEMPTS_WINDOW_MS = 10 * 60_000

/**
 * Public. The body is the PDF itself, so it can go to storage without being held
 * in memory. The other fields are headers, encoded because of special characters.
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

  const values = submissionSchema.safeParse({
    team: readHeader(request, "x-team-name"),
    email: readHeader(request, "x-email"),
  })
  if (!values.success || !request.body) {
    return fail(400, "Check the form and try again.")
  }

  const ip = getIP(request, auth.options) ?? "unknown"
  if (!allowAttempt(`writeup:${ip}`, MAX_ATTEMPTS, ATTEMPTS_WINDOW_MS)) {
    return fail(429, "Too many uploads. Wait 10 minutes, then try again.")
  }

  try {
    await submitWriteup(form, values.data, request.body)
  } catch (error) {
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
