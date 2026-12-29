import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3"

import { env } from "@/lib/env"

function createStorage() {
  const {
    S3_ENDPOINT: endpoint,
    S3_REGION: region,
    S3_BUCKET: bucket,
    S3_ACCESS_KEY_ID: accessKeyId,
    S3_SECRET_ACCESS_KEY: secretAccessKey,
  } = env
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null

  const client = new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
    // Not every S3 service supports the newer checksums.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  })
  return { client, bucket }
}

/** Null when the S3 variables aren't set. */
export const storage = createStorage()

export const isStorageReady = storage !== null

export async function getFileBuffer(key: string): Promise<Buffer> {
  if (!storage) throw new Error("File storage isn't set up")
  const { Body } = await storage.client.send(
    new GetObjectCommand({ Bucket: storage.bucket, Key: key })
  )
  if (!Body) throw new Error("Stored file is empty")
  return Buffer.from(await Body.transformToByteArray())
}
