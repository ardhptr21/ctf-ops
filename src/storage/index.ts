import "server-only"

import { Readable } from "node:stream"

import { DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3"
import { Upload } from "@aws-sdk/lib-storage"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"

import { isPreviewableImage } from "@/lib/attachments"
import { isStorageReady, storage } from "@/storage/client"

const LINK_EXPIRES_IN_SECONDS = 5 * 60

export { isStorageReady }

function getStorage() {
  if (!storage) throw new Error("File storage isn't set up")
  return storage
}

/** Uploads in parts, so only a few megabytes are in memory at a time. */
export async function uploadFile(
  key: string,
  body: AsyncIterable<Uint8Array>,
  contentType: string
) {
  const { client, bucket } = getStorage()
  await new Upload({
    client,
    queueSize: 1,
    params: {
      Bucket: bucket,
      Key: key,
      Body: Readable.from(body, { objectMode: false }),
      ContentType: contentType || "application/octet-stream",
    },
  }).done()
}

/** Uploads in parts, so only a few megabytes are in memory at a time. */
export async function uploadPdf(key: string, body: AsyncIterable<Uint8Array>) {
  await uploadFile(key, body, "application/pdf")
}

export async function deleteFile(key: string) {
  const { client, bucket } = getStorage()
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
}

function sanitizeDispositionName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "_") || "file"
}

/** A temporary link that opens the PDF in the browser. */
export function getPdfLink(key: string, fileName: string) {
  const { client, bucket } = getStorage()
  const safeName = sanitizeDispositionName(fileName)
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: "application/pdf",
      ResponseContentDisposition: `inline; filename="${safeName}"`,
    }),
    { expiresIn: LINK_EXPIRES_IN_SECONDS }
  )
}

/** Safe raster images open inline; everything else downloads as an attachment. */
export function getFileLink(
  key: string,
  fileName: string,
  contentType: string
) {
  const { client, bucket } = getStorage()
  const isInline = isPreviewableImage(contentType)
  const safeName = sanitizeDispositionName(fileName)
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: isInline ? contentType : "application/octet-stream",
      ResponseContentDisposition: `${isInline ? "inline" : "attachment"}; filename="${safeName}"`,
    }),
    { expiresIn: LINK_EXPIRES_IN_SECONDS }
  )
}
