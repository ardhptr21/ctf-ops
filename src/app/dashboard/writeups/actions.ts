"use server"

import { refresh } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { toDate } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import { writeupFormSchema } from "@/lib/validations/writeup"
import { deleteForm, deleteSubmission, saveForm } from "@/lib/writeups"

const DELETE_ERROR = "Couldn't delete the files. Try again."

/** Opens the page of the form when it is saved. */
export async function saveFormAction(
  id: unknown,
  input: unknown
): Promise<{ error: string; field?: "slug" }> {
  const user = await requireUser()
  if (!hasFeature(user, "writeups")) return { error: FORBIDDEN_MESSAGE }

  const parsedId = z.uuid().nullable().safeParse(id)
  const parsed = writeupFormSchema.safeParse(input)
  if (!parsedId.success || !parsed.success) {
    return { error: "Check the form and try again." }
  }

  const { timezone } = await getSettings()
  const { opensDate, opensTime, closesDate, closesTime, ...values } =
    parsed.data
  const result = await saveForm(parsedId.data, {
    ...values,
    opensAt: toDate(opensDate, opensTime, timezone),
    closesAt: toDate(closesDate, closesTime, timezone),
  })
  if ("error" in result) {
    return result.error === "slug_taken"
      ? { field: "slug", error: "Another form already uses this link." }
      : { error: "This form was deleted." }
  }
  redirect(`/dashboard/writeups/${result.id}`)
}

export async function deleteFormAction(id: string) {
  const user = await requireUser()
  if (!hasFeature(user, "writeups")) return { error: FORBIDDEN_MESSAGE }
  if (!z.uuid().safeParse(id).success) return

  try {
    await deleteForm(id)
  } catch (error) {
    console.error("Couldn't delete a writeup form:", error)
    return { error: DELETE_ERROR }
  }
  refresh()
}

export async function deleteSubmissionAction(id: string) {
  const user = await requireUser()
  if (!hasFeature(user, "writeups")) return { error: FORBIDDEN_MESSAGE }
  if (!z.uuid().safeParse(id).success) return

  try {
    await deleteSubmission(id)
  } catch (error) {
    console.error("Couldn't delete a writeup:", error)
    return { error: DELETE_ERROR }
  }
  refresh()
}
