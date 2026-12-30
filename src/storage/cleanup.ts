import {
  AbortMultipartUploadCommand,
  ListMultipartUploadsCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3"
import { inArray, lte } from "drizzle-orm"

import { db } from "@/db/client"
import {
  pendingUploads,
  scheduledMessageAttachments,
  writeupSubmissions,
} from "@/db/schema"
import { deleteFiles, isStorageReady, storage } from "@/storage/client"

const PENDING_BATCH_SIZE = 200
const DEFAULT_ORPHAN_GRACE_MS = 60 * 60_000
const MANAGED_PREFIXES = ["writeups/", "messages/"] as const
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type StorageCleanupSummary = {
  expiredPending: number
  orphanObjects: number
  abortedMultiparts: number
}

/**
 * Deletes expired pending uploads from S3 first, then removes their DB rows.
 * Keys whose S3 delete fails are left in `pending_uploads` to retry next sweep.
 */
export async function cleanupExpiredPendingUploads(now = new Date()) {
  if (!isStorageReady) return 0

  let totalDeleted = 0
  while (true) {
    const expired = await db
      .select({ id: pendingUploads.id, key: pendingUploads.key })
      .from(pendingUploads)
      .where(lte(pendingUploads.expiresAt, now))
      .limit(PENDING_BATCH_SIZE)

    if (expired.length === 0) break

    const { deleted } = await deleteFiles(expired.map((row) => row.key))
    const deletedSet = new Set(deleted)
    const idsToDelete = expired
      .filter((row) => deletedSet.has(row.key))
      .map((row) => row.id)

    if (idsToDelete.length === 0) break

    await db
      .delete(pendingUploads)
      .where(inArray(pendingUploads.id, idsToDelete))
    totalDeleted += idsToDelete.length

    if (expired.length < PENDING_BATCH_SIZE) break
  }

  return totalDeleted
}

function parseWriteupKey(key: string): { formId: string; id: string } | null {
  const match = /^writeups\/([^/]+)\/([^/]+)\.pdf$/.exec(key)
  if (!match) return null
  const [, formId, id] = match
  if (!UUID_RE.test(formId) || !UUID_RE.test(id)) return null
  return { formId, id }
}

function parseMessageKey(
  key: string
): { messageId: string; id: string } | null {
  const match = /^messages\/([^/]+)\/([^/]+)$/.exec(key)
  if (!match) return null
  const [, messageId, id] = match
  if (!UUID_RE.test(messageId) || !UUID_RE.test(id)) return null
  return { messageId, id }
}

/**
 * Reconciles S3 objects under managed prefixes against PostgreSQL. Any object
 * older than `graceMs` with no matching submission, attachment, or pending
 * upload row is removed from S3.
 */
export async function cleanupOrphanObjects(
  now = new Date(),
  graceMs = DEFAULT_ORPHAN_GRACE_MS
) {
  if (!storage) return 0

  const cutoff = now.getTime() - graceMs
  let totalRemoved = 0

  for (const prefix of MANAGED_PREFIXES) {
    let continuationToken: string | undefined

    do {
      const page = await storage.client.send(
        new ListObjectsV2Command({
          Bucket: storage.bucket,
          Prefix: prefix,
          ContinuationToken: continuationToken,
          MaxKeys: 500,
        })
      )
      continuationToken = page.IsTruncated
        ? page.NextContinuationToken
        : undefined

      const candidates = (page.Contents ?? [])
        .filter(
          (obj): obj is { Key: string; LastModified: Date } =>
            Boolean(obj.Key) &&
            obj.LastModified instanceof Date &&
            obj.LastModified.getTime() <= cutoff
        )
        .map((obj) => obj.Key)

      if (candidates.length === 0) continue

      const activeKeys = new Set<string>()

      const pendingRows = await db
        .select({ key: pendingUploads.key })
        .from(pendingUploads)
        .where(inArray(pendingUploads.key, candidates))
      for (const row of pendingRows) activeKeys.add(row.key)

      if (prefix === "writeups/") {
        const parsed = candidates
          .map((key) => ({ key, info: parseWriteupKey(key) }))
          .filter(
            (entry): entry is { key: string; info: { formId: string; id: string } } =>
              entry.info !== null
          )
        if (parsed.length > 0) {
          const rows = await db
            .select({
              id: writeupSubmissions.id,
              formId: writeupSubmissions.formId,
            })
            .from(writeupSubmissions)
            .where(
              inArray(
                writeupSubmissions.id,
                parsed.map((entry) => entry.info.id)
              )
            )
          for (const row of rows) {
            activeKeys.add(`writeups/${row.formId}/${row.id}.pdf`)
          }
        }
      } else if (prefix === "messages/") {
        const parsed = candidates
          .map((key) => ({ key, info: parseMessageKey(key) }))
          .filter(
            (
              entry
            ): entry is { key: string; info: { messageId: string; id: string } } =>
              entry.info !== null
          )
        if (parsed.length > 0) {
          const rows = await db
            .select({
              id: scheduledMessageAttachments.id,
              messageId: scheduledMessageAttachments.messageId,
            })
            .from(scheduledMessageAttachments)
            .where(
              inArray(
                scheduledMessageAttachments.id,
                parsed.map((entry) => entry.info.id)
              )
            )
          for (const row of rows) {
            activeKeys.add(`messages/${row.messageId}/${row.id}`)
          }
        }
      }

      const orphans = candidates.filter((key) => !activeKeys.has(key))
      if (orphans.length > 0) {
        const { deleted } = await deleteFiles(orphans)
        totalRemoved += deleted.length
      }
    } while (continuationToken)
  }

  return totalRemoved
}

/** Aborts incomplete multipart uploads older than `graceMs`. */
export async function abortStaleMultipartUploads(
  now = new Date(),
  graceMs = DEFAULT_ORPHAN_GRACE_MS
) {
  if (!storage) return 0

  const cutoff = now.getTime() - graceMs
  let aborted = 0
  let keyMarker: string | undefined
  let uploadIdMarker: string | undefined

  try {
    do {
      const page = await storage.client.send(
        new ListMultipartUploadsCommand({
          Bucket: storage.bucket,
          KeyMarker: keyMarker,
          UploadIdMarker: uploadIdMarker,
        })
      )
      keyMarker = page.IsTruncated ? page.NextKeyMarker : undefined
      uploadIdMarker = page.IsTruncated ? page.NextUploadIdMarker : undefined

      for (const upload of page.Uploads ?? []) {
        if (
          !upload.Key ||
          !upload.UploadId ||
          !(upload.Initiated instanceof Date) ||
          upload.Initiated.getTime() > cutoff
        ) {
          continue
        }
        await storage.client.send(
          new AbortMultipartUploadCommand({
            Bucket: storage.bucket,
            Key: upload.Key,
            UploadId: upload.UploadId,
          })
        )
        aborted += 1
      }
    } while (keyMarker)
  } catch (error) {
    console.warn(
      "Could not sweep incomplete multipart uploads:",
      error instanceof Error ? error.message : error
    )
  }

  return aborted
}

export async function runStorageCleanup(
  now = new Date(),
  orphanGraceMs = DEFAULT_ORPHAN_GRACE_MS
): Promise<StorageCleanupSummary> {
  if (!isStorageReady) {
    return { expiredPending: 0, orphanObjects: 0, abortedMultiparts: 0 }
  }

  const expiredPending = await cleanupExpiredPendingUploads(now)
  const orphanObjects = await cleanupOrphanObjects(now, orphanGraceMs)
  const abortedMultiparts = await abortStaleMultipartUploads(now, orphanGraceMs)

  return { expiredPending, orphanObjects, abortedMultiparts }
}
