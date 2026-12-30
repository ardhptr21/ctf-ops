import "server-only"

import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"

import { isPreviewableImage } from "@/lib/attachments"
import {
  deleteFile,
  deleteFiles,
  getFileBuffer,
  headFile,
  isStorageReady,
  readFileRange,
  storage,
} from "@/storage/client"

const LINK_EXPIRES_IN_SECONDS = 5 * 60
export const UPLOAD_URL_EXPIRES_IN_SECONDS = 5 * 60

export {
  deleteFile,
  deleteFiles,
  getFileBuffer,
  headFile,
  isStorageReady,
  readFileRange,
}

function getStorage() {
  if (!storage) throw new Error("File storage isn't set up")
  return storage
}

/**
 * Signs a single-use PUT URL with exact Content-Type and Content-Length so the
 * browser uploads directly to S3 and S3 itself rejects mismatched byte sizes.
 */
export function getUploadUrl({
  key,
  contentType,
  contentLength,
  expiresIn = UPLOAD_URL_EXPIRES_IN_SECONDS,
}: {
  key: string
  contentType: string
  contentLength: number
  expiresIn?: number
}) {
  const { signer, bucket } = getStorage()
  return getSignedUrl(
    signer,
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType || "application/octet-stream",
      ContentLength: contentLength,
    }),
    { expiresIn }
  )
}

function sanitizeDispositionName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "_") || "file"
}

/** A temporary link that opens the PDF in the browser. */
export function getPdfLink(key: string, fileName: string) {
  const { signer, bucket } = getStorage()
  const safeName = sanitizeDispositionName(fileName)
  return getSignedUrl(
    signer,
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
  const { signer, bucket } = getStorage()
  const isInline = isPreviewableImage(contentType)
  const safeName = sanitizeDispositionName(fileName)
  return getSignedUrl(
    signer,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: isInline ? contentType : "application/octet-stream",
      ResponseContentDisposition: `${isInline ? "inline" : "attachment"}; filename="${safeName}"`,
    }),
    { expiresIn: LINK_EXPIRES_IN_SECONDS }
  )
}
