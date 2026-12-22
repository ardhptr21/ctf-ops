import { z } from "zod"

const envSchema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "Set a PostgreSQL connection URL (postgresql://...)",
  }),
  /** Public address of the dashboard. Requests from other origins are refused. */
  BETTER_AUTH_URL: z.url({
    protocol: /^https?$/,
    error: "Set the address of the dashboard (http://localhost:3000)",
  }),
  /** Signs session cookies. Changing it signs everyone out. */
  BETTER_AUTH_SECRET: z
    .string("Set a random secret of at least 32 characters")
    .min(32, "Set a random secret of at least 32 characters"),
  /** Encrypts the bot token in the database. Changing it makes it unreadable. */
  ENCRYPTION_KEY: z
    .string("Set a random key of at least 32 characters")
    .min(32, "Set a random key of at least 32 characters"),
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
