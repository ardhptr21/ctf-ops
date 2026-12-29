import { z } from "zod"

export const EXTERNAL_AUTH_PROVIDERS = ["rctf"] as const

export function normalizeBaseUrl(raw: string) {
  return raw.trim().replace(/\/+$/, "")
}

const baseSchema = z.object({
  baseUrl: z
    .string()
    .trim()
    .pipe(
      z.url({
        protocol: /^https?$/,
        error: "Enter a full rCTF URL starting with https:// or http://.",
      })
    )
    .transform(normalizeBaseUrl),
  clientId: z
    .string()
    .trim()
    .min(1, "Enter the rCTF client ID.")
    .max(200, "Use 200 characters or fewer."),
  clientSecret: z
    .string()
    .trim()
    .max(512, "Use 512 characters or fewer."),
  enabled: z.boolean(),
})

export function createExternalAuthSchema(hasSecret: boolean) {
  return baseSchema.superRefine(({ clientSecret }, context) => {
    if (!hasSecret && !clientSecret) {
      context.addIssue({
        code: "custom",
        path: ["clientSecret"],
        message: "Enter the rCTF client secret.",
      })
    }
  })
}

export const externalAuthSchema = createExternalAuthSchema(false)

export type ExternalAuthFormValues = z.input<typeof baseSchema>
export type ExternalAuthValues = z.output<typeof baseSchema>
