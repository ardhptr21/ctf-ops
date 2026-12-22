import { z } from "zod"

const envSchema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "Set a PostgreSQL connection URL (postgresql://...)",
  }),
  /**
   * CTF OPS manages exactly one Discord server, so it is configuration rather
   * than data. Optional until the Discord integration needs it.
   */
  DISCORD_GUILD_ID: z
    .string()
    .regex(/^\d{17,20}$/, "Set a Discord server ID (17 to 20 digits)")
    .optional(),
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
