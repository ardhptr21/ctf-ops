import "server-only"

import { and, desc, eq, sql } from "drizzle-orm"

import { db } from "@/db"
import { pendingUploads, writeupForms, writeupSubmissions } from "@/db/schema"
import { env } from "@/lib/env"
import { assertPdfHeader, PDF_SIGNATURE_RANGE, PdfError } from "@/lib/pdf"
import { toSlug } from "@/lib/slug"
import type { SubmissionValues } from "@/lib/validations/writeup"
import {
  deleteFile,
  deleteFiles,
  getPdfLink,
  getUploadUrl,
  headFile,
  isStorageReady,
  readFileRange,
} from "@/storage"

export type WriteupForm = typeof writeupForms.$inferSelect
export type WriteupSubmission = typeof writeupSubmissions.$inferSelect
type WriteupFormData = Omit<WriteupForm, "id" | "createdAt" | "updatedAt">

const UNIQUE_VIOLATION = "23505"
const PENDING_WRITEUP_TTL_MS = 10 * 60_000

export function getFormState({
  opensAt,
  closesAt,
}: Pick<WriteupForm, "opensAt" | "closesAt">) {
  const now = Date.now()
  if (now < opensAt.getTime()) return "upcoming"
  return now < closesAt.getTime() ? "open" : "closed"
}

export function getPublicLink(slug: string) {
  return new URL(`/writeups/${slug}`, env.BETTER_AUTH_URL).toString()
}

export function listForms() {
  return db
    .select({
      id: writeupForms.id,
      title: writeupForms.title,
      slug: writeupForms.slug,
      opensAt: writeupForms.opensAt,
      closesAt: writeupForms.closesAt,
      requireAuth: writeupForms.requireAuth,
      teams: sql<number>`count(distinct coalesce(${writeupSubmissions.externalUserId}, lower(${writeupSubmissions.team})))::int`,
    })
    .from(writeupForms)
    .leftJoin(
      writeupSubmissions,
      eq(writeupSubmissions.formId, writeupForms.id)
    )
    .groupBy(writeupForms.id)
    .orderBy(desc(writeupForms.closesAt))
}

export async function getForm(id: string): Promise<WriteupForm | null> {
  const [form] = await db
    .select()
    .from(writeupForms)
    .where(eq(writeupForms.id, id))
  return form ?? null
}

export async function getFormBySlug(slug: string): Promise<WriteupForm | null> {
  const [form] = await db
    .select()
    .from(writeupForms)
    .where(eq(writeupForms.slug, slug))
  return form ?? null
}

/** Creates a form, or updates the one with the given ID. */
export async function saveForm(
  id: string | null,
  data: WriteupFormData
): Promise<{ id: string } | { error: "slug_taken" | "not_found" }> {
  try {
    const [form] = id
      ? await db
          .update(writeupForms)
          .set(data)
          .where(eq(writeupForms.id, id))
          .returning({ id: writeupForms.id })
      : await db
          .insert(writeupForms)
          .values(data)
          .returning({ id: writeupForms.id })
    return form ?? { error: "not_found" }
  } catch (error) {
    const cause = error instanceof Error ? error.cause : null
    if (cause && (cause as { code?: string }).code === UNIQUE_VIOLATION) {
      return { error: "slug_taken" }
    }
    throw error
  }
}

/** Deletes the files in batch first, so none are left behind without a record. */
export async function deleteForm(id: string) {
  const submissions = await listSubmissions(id)
  if (submissions.length > 0 && isStorageReady) {
    const { failed } = await deleteFiles(submissions.map(getKey))
    if (failed.length > 0) {
      throw new Error(`Could not delete ${failed.length} stored writeup file(s)`)
    }
  }
  await db.delete(writeupForms).where(eq(writeupForms.id, id))
}

/** Newest first. */
export function listSubmissions(formId: string) {
  return db
    .select()
    .from(writeupSubmissions)
    .where(eq(writeupSubmissions.formId, formId))
    .orderBy(desc(writeupSubmissions.createdAt))
}

/** Newest first, scoped strictly to a verified external participant ID. */
export function listParticipantSubmissions(
  formId: string,
  externalUserId: string
) {
  return db
    .select({
      id: writeupSubmissions.id,
      createdAt: writeupSubmissions.createdAt,
      fileSize: writeupSubmissions.fileSize,
    })
    .from(writeupSubmissions)
    .where(
      and(
        eq(writeupSubmissions.formId, formId),
        eq(writeupSubmissions.externalUserId, externalUserId)
      )
    )
    .orderBy(desc(writeupSubmissions.createdAt))
    .limit(50)
}

export async function getParticipantSubmissionLink(
  formId: string,
  submissionId: string,
  externalUserId: string
) {
  if (!isStorageReady) return null
  const [submission] = await db
    .select()
    .from(writeupSubmissions)
    .where(
      and(
        eq(writeupSubmissions.id, submissionId),
        eq(writeupSubmissions.formId, formId),
        eq(writeupSubmissions.externalUserId, externalUserId)
      )
    )
  if (!submission) return null
  const name = toSlug(submission.team) || "writeup"
  return getPdfLink(getKey(submission), `${name}.pdf`)
}

export class VersionLimitError extends Error {
  constructor(readonly maxVersions: number) {
    super(`Version limit of ${maxVersions} reached`)
  }
}

export class PendingUploadError extends Error {
  constructor(
    readonly reason: "not_found" | "expired" | "missing_file" | "closed"
  ) {
    super(reason)
  }
}

function getWriteupOwnerKey(
  formId: string,
  team: string,
  externalUserId: string | null
) {
  return `${formId}:${externalUserId ?? team.toLowerCase()}`
}

/**
 * Reserves a pending upload slot and returns a single-use presigned S3 PUT URL
 * locked to the exact file size and PDF content type.
 */
export async function createPendingWriteupUpload(
  form: WriteupForm,
  values: SubmissionValues & { externalUserId?: string | null },
  fileSize: number
): Promise<{ uploadId: string; uploadUrl: string }> {
  const maxBytes = form.maxFileMb * 1024 * 1024
  if (!Number.isInteger(fileSize) || fileSize <= 0 || fileSize > maxBytes) {
    throw new PdfError("too_large")
  }

  const externalUserId = values.externalUserId ?? null
  const teamWhere = getTeamSubmissionFilter(form.id, values.team, externalUserId)

  const [before] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(writeupSubmissions)
    .where(teamWhere)
  if ((before?.count ?? 0) >= form.maxVersions) {
    throw new VersionLimitError(form.maxVersions)
  }

  const id = crypto.randomUUID()
  const key = getKey({ id, formId: form.id })
  const ownerKey = getWriteupOwnerKey(form.id, values.team, externalUserId)
  const expiresAt = new Date(Date.now() + PENDING_WRITEUP_TTL_MS)

  await db.insert(pendingUploads).values({
    id,
    key,
    purpose: "writeup",
    ownerKey,
    fileName: "writeup.pdf",
    contentType: "application/pdf",
    expectedSize: fileSize,
    expiresAt,
  })

  try {
    const uploadUrl = await getUploadUrl({
      key,
      contentType: "application/pdf",
      contentLength: fileSize,
    })
    return { uploadId: id, uploadUrl }
  } catch (error) {
    await db.delete(pendingUploads).where(eq(pendingUploads.id, id))
    throw error
  }
}

/**
 * Verifies the directly-uploaded S3 object (exists, size within limit, valid
 * PDF signature) and atomically commits it into `writeup_submissions`.
 * Deletes the S3 object on any validation or version-limit failure.
 */
export async function confirmWriteupUpload(
  form: WriteupForm,
  values: SubmissionValues & { externalUserId?: string | null },
  uploadId: string
) {
  const externalUserId = values.externalUserId ?? null
  const ownerKey = getWriteupOwnerKey(form.id, values.team, externalUserId)

  const [pending] = await db
    .select()
    .from(pendingUploads)
    .where(
      and(
        eq(pendingUploads.id, uploadId),
        eq(pendingUploads.purpose, "writeup"),
        eq(pendingUploads.ownerKey, ownerKey)
      )
    )
  if (!pending) throw new PendingUploadError("not_found")

  const now = new Date()
  if (pending.expiresAt <= now) {
    await cleanupRejectedUpload(pending.id, pending.key)
    throw new PendingUploadError("expired")
  }
  if (pending.createdAt >= form.closesAt) {
    await cleanupRejectedUpload(pending.id, pending.key)
    throw new PendingUploadError("closed")
  }

  const head = await headFile(pending.key)
  if (!head) throw new PendingUploadError("missing_file")

  const maxBytes = form.maxFileMb * 1024 * 1024
  if (head.size <= 0 || head.size > maxBytes) {
    await cleanupRejectedUpload(pending.id, pending.key)
    throw new PdfError("too_large")
  }

  const header = await readFileRange(
    pending.key,
    0,
    Math.min(head.size, PDF_SIGNATURE_RANGE) - 1
  )
  if (!header) throw new PendingUploadError("missing_file")

  try {
    assertPdfHeader(header)
  } catch (error) {
    await cleanupRejectedUpload(pending.id, pending.key)
    throw error
  }

  const teamWhere = getTeamSubmissionFilter(form.id, values.team, externalUserId)
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ownerKey}))`)

      const claimed = await tx
        .delete(pendingUploads)
        .where(eq(pendingUploads.id, pending.id))
        .returning({ id: pendingUploads.id })
      if (claimed.length === 0) throw new PendingUploadError("not_found")

      const [current] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(writeupSubmissions)
        .where(teamWhere)
      if ((current?.count ?? 0) >= form.maxVersions) {
        throw new VersionLimitError(form.maxVersions)
      }

      await tx.insert(writeupSubmissions).values({
        id: pending.id,
        formId: form.id,
        team: values.team,
        email: values.email,
        externalUserId,
        fileSize: head.size,
      })
    })
  } catch (error) {
    if (error instanceof PendingUploadError && error.reason === "not_found") {
      throw error
    }
    await cleanupRejectedUpload(pending.id, pending.key)
    throw error
  }
}

export async function cancelPendingWriteupUpload(
  form: WriteupForm,
  values: SubmissionValues & { externalUserId?: string | null },
  uploadId: string
) {
  const externalUserId = values.externalUserId ?? null
  const ownerKey = getWriteupOwnerKey(form.id, values.team, externalUserId)

  const [pending] = await db
    .select({ id: pendingUploads.id, key: pendingUploads.key })
    .from(pendingUploads)
    .where(
      and(
        eq(pendingUploads.id, uploadId),
        eq(pendingUploads.purpose, "writeup"),
        eq(pendingUploads.ownerKey, ownerKey)
      )
    )
  if (!pending) return

  await cleanupRejectedUpload(pending.id, pending.key)
}

async function cleanupRejectedUpload(id: string, key: string) {
  try {
    if (isStorageReady) await deleteFile(key)
  } catch (error) {
    console.error(`Could not delete rejected upload ${key}:`, error)
    // Leave pending row in DB so background cleaner retries S3 deletion.
    return
  }
  await db.delete(pendingUploads).where(eq(pendingUploads.id, id))
}

function getTeamSubmissionFilter(
  formId: string,
  team: string,
  externalUserId: string | null
) {
  return externalUserId
    ? and(
        eq(writeupSubmissions.formId, formId),
        eq(writeupSubmissions.externalUserId, externalUserId)
      )
    : and(
        eq(writeupSubmissions.formId, formId),
        sql`lower(${writeupSubmissions.team}) = ${team.toLowerCase()}`
      )
}

export async function getSubmissionLink(id: string) {
  const submission = await getSubmission(id)
  if (!submission) return null
  const name = toSlug(submission.team) || "writeup"
  return getPdfLink(getKey(submission), `${name}.pdf`)
}

export async function deleteSubmission(id: string) {
  const submission = await getSubmission(id)
  if (!submission) return
  await deleteFile(getKey(submission))
  await db.delete(writeupSubmissions).where(eq(writeupSubmissions.id, id))
}

async function getSubmission(id: string) {
  const [submission] = await db
    .select()
    .from(writeupSubmissions)
    .where(eq(writeupSubmissions.id, id))
  return submission ?? null
}

function getKey(submission: Pick<WriteupSubmission, "id" | "formId">) {
  return `writeups/${submission.formId}/${submission.id}.pdf`
}
