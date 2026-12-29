import { z } from "zod"

export const MAX_FILE_MB = 100
export const DEFAULT_MAX_VERSIONS = 3
export const MAX_VERSIONS_LIMIT = 50

export const writeupFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Enter a title.")
      .max(100, "Use 100 characters or fewer."),
    slug: z
      .string()
      .trim()
      .min(1, "Enter a link.")
      .max(60, "Use 60 characters or fewer.")
      .regex(
        /^[a-z\d]+(-[a-z\d]+)*$/,
        "Use lowercase letters, numbers and single dashes."
      ),
    description: z.string().trim().max(2000, "Use 2,000 characters or fewer."),
    opensDate: z.iso.date("Choose a date."),
    opensTime: z.iso.time({ precision: -1, error: "Choose a time." }),
    closesDate: z.iso.date("Choose a date."),
    closesTime: z.iso.time({ precision: -1, error: "Choose a time." }),
    maxFileMb: z
      .int("Enter a whole number.")
      .min(1, "Use at least 1 MB.")
      .max(MAX_FILE_MB, `Use ${MAX_FILE_MB} MB or less.`),
    maxVersions: z
      .int("Enter a whole number.")
      .min(1, "Use at least 1.")
      .max(MAX_VERSIONS_LIMIT, `Use ${MAX_VERSIONS_LIMIT} or fewer.`),
    requireAuth: z.boolean(),
  })
  .refine(
    (form) =>
      `${form.closesDate}T${form.closesTime}` >
      `${form.opensDate}T${form.opensTime}`,
    {
      path: ["closesTime"],
      error: "Choose a time after the opening time.",
    }
  )

export type WriteupFormValues = z.infer<typeof writeupFormSchema>

export const submissionSchema = z.object({
  team: z
    .string()
    .trim()
    .min(1, "Enter your team name.")
    .max(100, "Use 100 characters or fewer."),
  email: z
    .email("Enter a valid email address.")
    .max(254, "Use 254 characters or fewer."),
})

export type SubmissionValues = z.infer<typeof submissionSchema>
