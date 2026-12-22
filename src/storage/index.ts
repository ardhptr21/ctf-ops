import "server-only"

import { Readable } from "node:stream"

import { DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3"
import { Upload } from "@aws-sdk/lib-storage"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"

import { storage } from "@/storage/client"

const LINK_EXPIRES_IN_SECONDS = 5 * 60

export const isStorageReady = storage !== null

function getStorage() {
  if (!storage) throw new Error("File storage isn't set up")
  return storage
}

/** Uploads in parts, so only a few megabytes are in memory at a time. */
export async function uploadPdf(key: string, body: AsyncIterable<Uint8Array>) {
  const { client, bucket } = getStorage()
  await new Upload({
    client,
    queueSize: 1,
    params: {
      Bucket: bucket,
      Key: key,
      Body: Readable.from(body, { objectMode: false }),
      ContentType: "application/pdf",
    },
  }).done()
}

export async function deleteFile(key: string) {
  const { client, bucket } = getStorage()
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
}

/** A temporary link that opens the PDF in the browser. */
export function getPdfLink(key: string, fileName: string) {
  const { client, bucket } = getStorage()
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: "application/pdf",
      ResponseContentDisposition: `inline; filename="${fileName}"`,
    }),
    { expiresIn: LINK_EXPIRES_IN_SECONDS }
  )
}
