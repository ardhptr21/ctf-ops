import { z } from "zod"

const STORAGE_KEYS = [
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const

const envSchema = z
  .object({
    DATABASE_URL: z.url({
      protocol: /^postgres(ql)?$/,
      error: "Set a PostgreSQL connection URL (postgresql://...)",
    }),
    BETTER_AUTH_URL: z.url({
      protocol: /^https?$/,
      error: "Set the address of the dashboard (http://localhost:3000)",
    }),
    BETTER_AUTH_SECRET: z
      .string("Set a random secret of at least 32 characters")
      .min(32, "Set a random secret of at least 32 characters"),
    ENCRYPTION_KEY: z
      .string("Set a random key of at least 32 characters")
      .min(32, "Set a random key of at least 32 characters"),
    S3_ENDPOINT: z
      .url({
        protocol: /^https?$/,
        error: "Set the address of the S3 server (https://...)",
      })
      .optional(),
    S3_PUBLIC_ENDPOINT: z
      .url({
        protocol: /^https?$/,
        error: "Set the public address of the S3 server (https://...)",
      })
      .optional(),
    S3_REGION: z.string().default("us-east-1"),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
  })
  .superRefine((values, context) => {
    // File storage is optional, but half a configuration is a mistake.
    const missing = STORAGE_KEYS.filter((key) => !values[key])
    if (missing.length === STORAGE_KEYS.length) return
    for (const key of missing) {
      context.addIssue({
        code: "custom",
        path: [key],
        message: "Set all S3 variables, or none of them",
      })
    }
  })

function loadEnv() {
  // Treat `KEY=` in .env files as not set.
  const source = Object.fromEntries(
    Object.entries(process.env).filter(([, value]) => value !== "")
  )
  const result = envSchema.safeParse(source)
  if (result.success) return result.data

  // List variable names and rules only, never the values.
  const issues = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n")
  throw new Error(
    `Invalid environment variables:\n${issues}\nSee .env.example for the expected values.`
  )
}

/** Validated server environment. Do not import from client components. */
export const env = loadEnv()
