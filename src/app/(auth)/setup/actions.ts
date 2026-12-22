"use server"

import { createFirstUser } from "@/lib/auth/setup"
import { setupSchema } from "@/lib/validations/auth"

/** Public on purpose: `createFirstUser` refuses once any account exists. */
export async function setupAction(input: unknown): Promise<{ error?: string }> {
  const result = setupSchema.safeParse(input)
  if (!result.success) return { error: "Check the form and try again." }

  const created = await createFirstUser(result.data)
  if (!created) return { error: "Setup is already complete. Sign in instead." }

  return {}
}
