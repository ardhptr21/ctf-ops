import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3"

import { env } from "@/lib/env"

const DELETE_BATCH_LIMIT = 1_000

function createClient(endpoint: string) {
  return new S3Client({
    endpoint,
    region: env.S3_REGION,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    },
    forcePathStyle: true,
    // Not every S3 service supports the newer checksums.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  })
}

function createStorage() {
  const {
    S3_ENDPOINT: endpoint,
    S3_PUBLIC_ENDPOINT: publicEndpoint,
    S3_BUCKET: bucket,
    S3_ACCESS_KEY_ID: accessKeyId,
    S3_SECRET_ACCESS_KEY: secretAccessKey,
  } = env
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null

  const client = createClient(endpoint)
  const signer =
    publicEndpoint && publicEndpoint !== endpoint
      ? createClient(publicEndpoint)
      : client

  return { client, signer, bucket }
}

/** Null when the S3 variables aren't set. */
export const storage = createStorage()

export const isStorageReady = storage !== null

function isNotFoundError(error: unknown) {
  if (!(error instanceof S3ServiceException)) return false
  return (
    error.name === "NotFound" ||
    error.name === "NoSuchKey" ||
    error.$metadata.httpStatusCode === 404
  )
}

export async function getFileBuffer(key: string): Promise<Buffer> {
  if (!storage) throw new Error("File storage isn't set up")
  const { Body } = await storage.client.send(
    new GetObjectCommand({ Bucket: storage.bucket, Key: key })
  )
  if (!Body) throw new Error("Stored file is empty")
  return Buffer.from(await Body.transformToByteArray())
}

export async function headFile(
  key: string
): Promise<{ size: number; contentType: string | null } | null> {
  if (!storage) throw new Error("File storage isn't set up")
  try {
    const result = await storage.client.send(
      new HeadObjectCommand({ Bucket: storage.bucket, Key: key })
    )
    return {
      size: result.ContentLength ?? 0,
      contentType: result.ContentType ?? null,
    }
  } catch (error) {
    if (isNotFoundError(error)) return null
    throw error
  }
}

export async function readFileRange(
  key: string,
  start: number,
  end: number
): Promise<Buffer | null> {
  if (!storage) throw new Error("File storage isn't set up")
  try {
    const { Body } = await storage.client.send(
      new GetObjectCommand({
        Bucket: storage.bucket,
        Key: key,
        Range: `bytes=${start}-${end}`,
      })
    )
    if (!Body) return null
    return Buffer.from(await Body.transformToByteArray())
  } catch (error) {
    if (isNotFoundError(error)) return null
    throw error
  }
}

export async function deleteFile(key: string) {
  if (!storage) throw new Error("File storage isn't set up")
  await storage.client.send(
    new DeleteObjectCommand({ Bucket: storage.bucket, Key: key })
  )
}

/**
 * Deletes keys in S3 batches of up to 1,000. Missing keys count as deleted.
 * Returns any keys that S3 reported as failed to delete.
 */
export async function deleteFiles(
  keys: readonly string[]
): Promise<{ deleted: string[]; failed: string[] }> {
  const unique = Array.from(new Set(keys)).filter(Boolean)
  if (unique.length === 0) return { deleted: [], failed: [] }
  if (!storage) throw new Error("File storage isn't set up")

  const deleted: string[] = []
  const failed: string[] = []

  for (let i = 0; i < unique.length; i += DELETE_BATCH_LIMIT) {
    const batch = unique.slice(i, i + DELETE_BATCH_LIMIT)
    const response = await storage.client.send(
      new DeleteObjectsCommand({
        Bucket: storage.bucket,
        Delete: {
          Objects: batch.map((Key) => ({ Key })),
          Quiet: true,
        },
      })
    )

    const failedSet = new Set(
      (response.Errors ?? [])
        .map((entry) => entry.Key)
        .filter((key): key is string => Boolean(key))
    )
    for (const key of batch) {
      if (failedSet.has(key)) failed.push(key)
      else deleted.push(key)
    }
  }

  return { deleted, failed }
}
