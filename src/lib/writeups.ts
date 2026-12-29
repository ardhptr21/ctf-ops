import "server-only"

import { and, desc, eq, sql } from "drizzle-orm"

import { db } from "@/db"
import { writeupForms, writeupSubmissions } from "@/db/schema"
import { env } from "@/lib/env"
import { checkPdf } from "@/lib/pdf"
import { toSlug } from "@/lib/slug"
import type { SubmissionValues } from "@/lib/validations/writeup"
import { deleteFile, getPdfLink, isStorageReady, uploadPdf } from "@/storage"

export type WriteupForm = typeof writeupForms.$inferSelect
export type WriteupSubmission = typeof writeupSubmissions.$inferSelect
type WriteupFormData = Omit<WriteupForm, "id" | "createdAt" | "updatedAt">

const UNIQUE_VIOLATION = "23505"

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

/** Deletes the files first, so none are left behind without a record. */
export async function deleteForm(id: string) {
  const submissions = await listSubmissions(id)
  for (const submission of submissions) await deleteFile(getKey(submission))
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

/** Stores the file, then the submission. Throws `PdfError` or `VersionLimitError`. */
export async function submitWriteup(
  form: WriteupForm,
  values: SubmissionValues & { externalUserId?: string | null },
  file: AsyncIterable<Uint8Array>
) {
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
  let fileSize = 0

  async function* measure() {
    for await (const chunk of checkPdf(file, form.maxFileMb * 1024 * 1024)) {
      fileSize += chunk.byteLength
      yield chunk
    }
  }

  await uploadPdf(key, measure())
  try {
    const lockKey = `${form.id}:${externalUserId ?? values.team.toLowerCase()}`
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${lockKey}))`)
      const [current] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(writeupSubmissions)
        .where(teamWhere)
      if ((current?.count ?? 0) >= form.maxVersions) {
        throw new VersionLimitError(form.maxVersions)
      }

      await tx.insert(writeupSubmissions).values({
        id,
        formId: form.id,
        team: values.team,
        email: values.email,
        externalUserId,
        fileSize,
      })
    })
  } catch (error) {
    await deleteFile(key)
    throw error
  }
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

function getKey({ id, formId }: Pick<WriteupSubmission, "id" | "formId">) {
  return `writeups/${formId}/${id}.pdf`
}
