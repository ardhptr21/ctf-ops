import type { SubmissionValues } from "@/lib/validations/writeup"

/**
 * Uploads the file and returns a message when it fails. Uses XMLHttpRequest
 * because `fetch` can't report the upload progress.
 */
export function uploadWriteup(
  slug: string,
  { team, email }: SubmissionValues,
  file: File,
  onProgress: (progress: number) => void
) {
  return new Promise<string | null>((resolve) => {
    const request = new XMLHttpRequest()
    request.open("POST", `/api/writeups/${slug}`)
    request.responseType = "json"
    request.setRequestHeader("Content-Type", "application/pdf")
    request.setRequestHeader("X-Team-Name", encodeURIComponent(team))
    request.setRequestHeader("X-Email", encodeURIComponent(email))

    request.upload.onprogress = ({ loaded, total }) => {
      if (total > 0) onProgress(loaded / total)
    }
    request.onload = () => {
      if (request.status === 201) resolve(null)
      else resolve(request.response?.error ?? "The upload failed. Try again.")
    }
    request.onerror = () => {
      resolve("The upload failed. Check your connection and try again.")
    }
    request.send(file)
  })
}
