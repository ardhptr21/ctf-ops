import { z } from "zod"

import { PdfError } from "@/lib/pdf"
import {
  cancelPendingWriteupUpload,
  confirmWriteupUpload,
  getFormBySlug,
  getFormState,
  PendingUploadError,
  VersionLimitError,
} from "@/lib/writeups"
import { isStorageReady } from "@/storage"

import { failWriteup, resolveWriteupSubmitter } from "./_submitter"

const confirmBodySchema = z.object({
  uploadId: z.uuid(),
  team: z.unknown().optional(),
  email: z.unknown().optional(),
})

/**
 * Step 2 of writeup submission: verifies the S3 object uploaded via the
 * presigned PUT URL (size + PDF signature) and commits the DB record.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/writeups/[slug]">
) {
  const form = await getFormBySlug((await params).slug)
  if (!form) return failWriteup(404, "This form doesn't exist.")

  const state = getFormState(form)
  if (state === "upcoming") {
    return failWriteup(403, "Submissions aren't open yet.")
  }
  if (!isStorageReady) {
    return failWriteup(503, "Uploads aren't available right now.")
  }

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return failWriteup(400, "Check the form and try again.")
  }

  const parsed = confirmBodySchema.safeParse(rawBody)
  if (!parsed.success) {
    return failWriteup(400, "Check the form and try again.")
  }

  const resolved = await resolveWriteupSubmitter(
    request,
    form,
    parsed.data as Record<string, unknown>
  )
  if (!resolved.ok) return resolved.response

  try {
    await confirmWriteupUpload(form, resolved.submitter, parsed.data.uploadId)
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
      return error.reason === "too_large"
        ? failWriteup(413, `The file is larger than ${form.maxFileMb} MB.`)
        : failWriteup(415, "This file isn't a PDF.")
    }
    if (error instanceof PendingUploadError) {
      switch (error.reason) {
        case "closed":
          return failWriteup(403, "Submissions are closed.")
        case "expired":
          return failWriteup(
            410,
            "The upload expired before finishing. Try again."
          )
        case "missing_file":
          return failWriteup(400, "The uploaded file wasn't found. Try again.")
        default:
          return failWriteup(404, "Upload session not found. Try again.")
      }
    }
    console.error("Writeup confirm failed:", error)
    return failWriteup(500, "The upload failed. Try again.")
  }

  return Response.json({ ok: true }, { status: 201 })
}

/** Cleans up a pending upload immediately if the client aborts or S3 PUT fails. */
export async function DELETE(
  request: Request,
  { params }: RouteContext<"/api/writeups/[slug]">
) {
  const form = await getFormBySlug((await params).slug)
  if (!form || !isStorageReady) return Response.json({ ok: true })

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return Response.json({ ok: true })
  }

  const parsed = confirmBodySchema.safeParse(rawBody)
  if (!parsed.success) return Response.json({ ok: true })

  const resolved = await resolveWriteupSubmitter(
    request,
    form,
    parsed.data as Record<string, unknown>
  )
  if (!resolved.ok) return resolved.response

  await cancelPendingWriteupUpload(
    form,
    resolved.submitter,
    parsed.data.uploadId
  )
  return Response.json({ ok: true })
}
