"use server"

import { refresh } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { FORBIDDEN_MESSAGE, isAdmin } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import {
  createUser,
  deleteUser,
  resetUserPassword,
  updateUser,
} from "@/lib/users"
import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
} from "@/lib/validations/users"

type SaveUserResult = { error: string; field?: "email" | "role" }

export async function createUserAction(
  input: unknown
): Promise<SaveUserResult> {
  const actor = await requireUser()
  if (!isAdmin(actor)) return { error: FORBIDDEN_MESSAGE }

  const parsed = createUserSchema.safeParse(input)
  if (!parsed.success) {
    return { error: "Check the form and try again." }
  }

  const result = await createUser(parsed.data)
  if ("error" in result) {
    return { field: "email", error: "Another user already uses this email." }
  }

  redirect("/dashboard/users")
}

export async function updateUserAction(
  id: unknown,
  input: unknown
): Promise<SaveUserResult> {
  const actor = await requireUser()
  if (!isAdmin(actor)) return { error: FORBIDDEN_MESSAGE }

  const parsedId = z.string().min(1).safeParse(id)
  const parsed = updateUserSchema.safeParse(input)
  if (!parsedId.success || !parsed.success) {
    return { error: "Check the form and try again." }
  }

  const result = await updateUser(parsedId.data, parsed.data, actor.id)
  if ("error" in result) {
    switch (result.error) {
      case "email_taken":
        return { field: "email", error: "Another user already uses this email." }
      case "cannot_demote_self":
        return { field: "role", error: "You can't change your own role." }
      case "last_admin":
        return {
          field: "role",
          error: "At least one admin must remain.",
        }
      case "not_found":
        return { error: "This user was deleted." }
    }
  }

  redirect("/dashboard/users")
}

export async function resetUserPasswordAction(
  id: unknown,
  input: unknown
): Promise<{ ok: true } | { ok: false; error: string }> {
  const actor = await requireUser()
  if (!isAdmin(actor)) return { ok: false, error: FORBIDDEN_MESSAGE }

  const parsedId = z.string().min(1).safeParse(id)
  const parsed = resetPasswordSchema.safeParse(input)
  if (!parsedId.success || !parsed.success) {
    return { ok: false, error: "Check the form and try again." }
  }

  const result = await resetUserPassword(parsedId.data, parsed.data.password)
  if ("error" in result) {
    return { ok: false, error: "This user was deleted." }
  }

  refresh()
  return { ok: true }
}

export async function deleteUserAction(id: string) {
  const actor = await requireUser()
  if (!isAdmin(actor)) return { error: FORBIDDEN_MESSAGE }
  if (!z.string().min(1).safeParse(id).success) return

  const result = await deleteUser(id, actor.id)
  if ("error" in result) {
    switch (result.error) {
      case "cannot_delete_self":
        return { error: "You can't delete your own account." }
      case "last_admin":
        return { error: "At least one admin must remain." }
      case "not_found":
        return { error: "This user was already deleted." }
    }
  }

  refresh()
}
