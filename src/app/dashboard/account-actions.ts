"use server"

import { requireUser } from "@/lib/auth/session"
import { changeOwnPassword } from "@/lib/users"
import { changePasswordSchema } from "@/lib/validations/users"

type ChangePasswordResult =
  | { ok: true }
  | { ok: false; error: string; field?: "currentPassword" }

export async function changeOwnPasswordAction(
  input: unknown
): Promise<ChangePasswordResult> {
  const user = await requireUser()

  const parsed = changePasswordSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: "Check the form and try again." }
  }

  const result = await changeOwnPassword(
    user.id,
    parsed.data.currentPassword,
    parsed.data.newPassword
  )
  if ("error" in result) {
    return result.error === "wrong_password"
      ? {
          ok: false,
          field: "currentPassword",
          error: "Current password is incorrect.",
        }
      : { ok: false, error: "Couldn't change your password." }
  }

  return { ok: true }
}
