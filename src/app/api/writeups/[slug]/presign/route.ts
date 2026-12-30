import { getIP } from "better-auth/api"
import { z } from "zod"

import { auth } from "@/lib/auth"
import { PdfError } from "@/lib/pdf"
import { allowAttempt } from "@/lib/rate-limit"
import {
  createPendingWriteupUpload,
  getFormBySlug,
  getFormState,
  VersionLimitError,
} from "@/lib/writeups"
import { isStorageReady } from "@/storage"

import { failWriteup, resolveWriteupSubmitter } from "../_submitter"

// Several teams can share one address, for example at an on-site CTF.
const MAX_ATTEMPTS = 20
const ATTEMPTS_WINDOW_MS = 10 * 60_000

const presignBodySchema = z.object({
  fileSize: z.number().int().positive(),
  team: z.unknown().optional(),
  email: z.unknown().optional(),
})

/**
 * Step 1 of writeup submission: validates limits/auth, reserves a pending S3
 * upload row, and returns a single-use presigned PUT URL locked to `fileSize`.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/writeups/[slug]/presign">
) {
  const form = await getFormBySlug((await params).slug)
  if (!form) return failWriteup(404, "This form doesn't exist.")

  const state = getFormState(form)
  if (state === "upcoming") {
    return failWriteup(403, "Submissions aren't open yet.")
  }
  if (state === "closed") return failWriteup(403, "Submissions are closed.")
  if (!isStorageReady) {
    return failWriteup(503, "Uploads aren't available right now.")
  }

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return failWriteup(400, "Check the form and try again.")
  }

  const parsed = presignBodySchema.safeParse(rawBody)
  if (!parsed.success) {
    return failWriteup(400, "Check the form and try again.")
  }

  const resolved = await resolveWriteupSubmitter(
    request,
    form,
    parsed.data as Record<string, unknown>
  )
  if (!resolved.ok) return resolved.response

  const ip = getIP(request, auth.options) ?? "unknown"
  if (!allowAttempt(`writeup:${ip}`, MAX_ATTEMPTS, ATTEMPTS_WINDOW_MS)) {
    return failWriteup(
      429,
      "Too many uploads. Wait 10 minutes, then try again."
    )
  }

  try {
    const result = await createPendingWriteupUpload(
      form,
      resolved.submitter,
      parsed.data.fileSize
    )
    return Response.json(result, { status: 201 })
  } catch (error) {
    if (error instanceof VersionLimitError) {
      return failWriteup(
        409,
        error.maxVersions === 1
          ? "You already submitted a writeup for this form."
          : `You've reached the limit of ${error.maxVersions} versions.`
      )
    }
    if (error instanceof PdfError) {
      return failWriteup(413, `The file is larger than ${form.maxFileMb} MB.`)
    }
    console.error("Writeup presign failed:", error)
    return failWriteup(500, "Could not start the upload. Try again.")
  }
}
