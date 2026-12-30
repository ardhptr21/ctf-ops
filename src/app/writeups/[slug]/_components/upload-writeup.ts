import type { SubmissionValues } from "@/lib/validations/writeup"

type PresignResponse = {
  uploadId?: string
  uploadUrl?: string
  error?: string
}

/**
 * 3-step direct-to-S3 upload:
 * 1. Request a presigned PUT URL locked to the file's size.
 * 2. PUT the file directly to S3 with progress reporting via XMLHttpRequest.
 * 3. Confirm with the server so it verifies size + PDF header and saves to DB.
 */
export async function uploadWriteup(
  slug: string,
  values: SubmissionValues | null,
  file: File,
  onProgress: (progress: number) => void
): Promise<string | null> {
  const identity = values ? { team: values.team, email: values.email } : {}

  let presignRes: Response
  try {
    presignRes = await fetch(`/api/writeups/${slug}/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...identity, fileSize: file.size }),
    })
  } catch {
    return "The upload failed. Check your connection and try again."
  }

  let presign: PresignResponse | null = null
  try {
    presign = (await presignRes.json()) as PresignResponse
  } catch {
    presign = null
  }

  if (!presignRes.ok || !presign?.uploadId || !presign.uploadUrl) {
    return presign?.error ?? "Could not start the upload. Try again."
  }

  const { uploadId, uploadUrl } = presign
  const putError = await putDirectToStorage(uploadUrl, file, onProgress)
  if (putError) {
    // Best-effort immediate cleanup; background sweeper also catches expired rows.
    void fetch(`/api/writeups/${slug}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...identity, uploadId }),
    }).catch(() => {})
    return putError
  }

  let confirmRes: Response
  try {
    confirmRes = await fetch(`/api/writeups/${slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...identity, uploadId }),
    })
  } catch {
    return "Could not finish saving the upload. Try again."
  }

  if (confirmRes.status === 201) return null

  try {
    const body = (await confirmRes.json()) as { error?: string }
    return body.error ?? "The upload failed. Try again."
  } catch {
    return "The upload failed. Try again."
  }
}

function putDirectToStorage(
  uploadUrl: string,
  file: File,
  onProgress: (progress: number) => void
) {
  return new Promise<string | null>((resolve) => {
    const request = new XMLHttpRequest()
    request.open("PUT", uploadUrl)
    request.setRequestHeader("Content-Type", "application/pdf")

    request.upload.onprogress = ({ loaded, total }) => {
      if (total > 0) onProgress(loaded / total)
    }
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress(1)
        resolve(null)
      } else {
        resolve("The upload failed. Try again.")
      }
    }
    request.onerror = () => {
      resolve("The upload failed. Check your connection and try again.")
    }
    request.send(file)
  })
}
