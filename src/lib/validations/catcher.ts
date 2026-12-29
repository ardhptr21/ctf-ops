import { z } from "zod"

export const CATCHER_CONTENT_TYPES = ["text/plain", "application/json"] as const

export const CATCHER_STATUS_PRESETS = [
  { value: 200, label: "200 OK" },
  { value: 204, label: "204 No Content" },
  { value: 403, label: "403 Forbidden" },
  { value: 404, label: "404 Not Found" },
  { value: 500, label: "500 Server Error" },
] as const

const NULL_BODY_STATUSES = new Set([204, 205, 304])

export function isNullBodyStatus(status: number) {
  return NULL_BODY_STATUSES.has(status)
}

const MAX_RESPONSE_BODY_BYTES = 16 * 1024
export const MAX_HIT_BODY_BYTES = 8 * 1024

export const catcherSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter a name.")
      .max(100, "Use 100 characters or fewer."),
    notes: z.string().trim().max(1000, "Use 1,000 characters or fewer."),
    token: z
      .string()
      .trim()
      .regex(
        /^[a-zA-Z0-9_-]{4,64}$/,
        "Use 4 to 64 letters, numbers, hyphens, or underscores."
      ),
    enabled: z.boolean(),
    responseStatus: z
      .int("Choose a valid HTTP status.")
      .min(200, "Use a status between 200 and 599.")
      .max(599, "Use a status between 200 and 599."),
    responseContentType: z.enum(CATCHER_CONTENT_TYPES),
    responseBody: z
      .string()
      .max(
        MAX_RESPONSE_BODY_BYTES,
        `Use ${MAX_RESPONSE_BODY_BYTES.toLocaleString()} characters or fewer.`
      ),
  })
  .superRefine(
    ({ responseStatus, responseContentType, responseBody }, context) => {
      if (
        responseContentType === "application/json" &&
        !isNullBodyStatus(responseStatus) &&
        responseBody.trim()
      ) {
        try {
          JSON.parse(responseBody)
        } catch {
          context.addIssue({
            code: "custom",
            path: ["responseBody"],
            message: "Enter valid JSON.",
          })
        }
      }
    }
  )

export type CatcherValues = z.infer<typeof catcherSchema>
