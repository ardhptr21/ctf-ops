import "server-only"

import { cache } from "react"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import {
  normalizeFeatures,
  normalizeRole,
  type Feature,
  type UserRole,
} from "@/lib/auth/permissions"

export type CurrentUser = {
  id: string
  name: string
  email: string
  role: UserRole
  features: Feature[]
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return null

  const { id, name, email, role, features } = session.user
  return {
    id,
    name,
    email,
    role: normalizeRole(role),
    features: normalizeFeatures(features),
  }
})

/**
 * Call this in every protected page and server action. Layouts don't re-render
 * on navigation and the proxy only looks for a cookie, so neither is enough.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) redirect("/login")
  return user
}
