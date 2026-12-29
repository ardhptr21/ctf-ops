import "server-only"

import { headers } from "next/headers"
import { and, asc, eq, ne, sql } from "drizzle-orm"

import { db } from "@/db"
import { accounts, sessions, users } from "@/db/schema"
import { auth } from "@/lib/auth"
import {
  normalizeFeatures,
  normalizeRole,
  type Feature,
  type UserRole,
} from "@/lib/auth/permissions"
import type {
  CreateUserValues,
  UpdateUserValues,
} from "@/lib/validations/users"

const UNIQUE_VIOLATION = "23505"
// Any constant works, as long as nothing else locks on the same number.
const ADMIN_LOCK_ID = 7_283_003

export type DashboardUser = {
  id: string
  name: string
  email: string
  role: UserRole
  features: Feature[]
  createdAt: Date
}

function toDashboardUser(row: {
  id: string
  name: string
  email: string
  role: string
  features: Feature[]
  createdAt: Date
}): DashboardUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: normalizeRole(row.role),
    features: normalizeFeatures(row.features),
    createdAt: row.createdAt,
  }
}

export async function listUsers(): Promise<DashboardUser[]> {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      features: users.features,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.createdAt), asc(users.id))

  return rows.map(toDashboardUser)
}

export async function getUser(id: string): Promise<DashboardUser | null> {
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      features: users.features,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id))

  return row ? toDashboardUser(row) : null
}

export async function createUser(
  values: CreateUserValues
): Promise<{ id: string } | { error: "email_taken" }> {
  const { password: hasher } = await auth.$context
  const passwordHash = await hasher.hash(values.password)
  const userId = crypto.randomUUID()
  const features =
    values.role === "admin" ? [] : normalizeFeatures(values.features)

  try {
    await db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        name: values.name,
        email: values.email,
        role: values.role,
        features,
      })
      await tx.insert(accounts).values({
        id: crypto.randomUUID(),
        userId,
        accountId: userId,
        providerId: "credential",
        password: passwordHash,
      })
    })
    return { id: userId }
  } catch (error) {
    const cause = error instanceof Error ? error.cause : null
    if (cause && (cause as { code?: string }).code === UNIQUE_VIOLATION) {
      return { error: "email_taken" }
    }
    throw error
  }
}

export async function updateUser(
  id: string,
  values: UpdateUserValues,
  actorId: string
): Promise<
  | { ok: true }
  | {
      error:
        | "not_found"
        | "email_taken"
        | "cannot_demote_self"
        | "last_admin"
    }
> {
  if (id === actorId && values.role !== "admin") {
    return { error: "cannot_demote_self" }
  }

  const features =
    values.role === "admin" ? [] : normalizeFeatures(values.features)

  try {
    return await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${ADMIN_LOCK_ID})`)

      const [existing] = await tx
        .select({ id: users.id, role: users.role })
        .from(users)
        .where(eq(users.id, id))
      if (!existing) return { error: "not_found" as const }

      if (existing.role === "admin" && values.role !== "admin") {
        const [admins] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(users)
          .where(eq(users.role, "admin"))
        if ((admins?.count ?? 0) <= 1) return { error: "last_admin" as const }
      }

      await tx
        .update(users)
        .set({
          name: values.name,
          email: values.email,
          role: values.role,
          features,
        })
        .where(eq(users.id, id))

      return { ok: true as const }
    })
  } catch (error) {
    const cause = error instanceof Error ? error.cause : null
    if (cause && (cause as { code?: string }).code === UNIQUE_VIOLATION) {
      return { error: "email_taken" }
    }
    throw error
  }
}

/** Resets a user's password and signs out all their active sessions. */
export async function resetUserPassword(
  id: string,
  newPassword: string
): Promise<{ ok: true } | { error: "not_found" }> {
  const { password: hasher } = await auth.$context
  const passwordHash = await hasher.hash(newPassword)

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, id))
    if (!existing) return { error: "not_found" as const }

    const updated = await tx
      .update(accounts)
      .set({ password: passwordHash })
      .where(and(eq(accounts.userId, id), eq(accounts.providerId, "credential")))
      .returning({ id: accounts.id })

    if (updated.length === 0) {
      await tx.insert(accounts).values({
        id: crypto.randomUUID(),
        userId: id,
        accountId: id,
        providerId: "credential",
        password: passwordHash,
      })
    }

    await tx.delete(sessions).where(eq(sessions.userId, id))
    return { ok: true as const }
  })
}

export async function deleteUser(
  id: string,
  actorId: string
): Promise<
  { ok: true } | { error: "not_found" | "cannot_delete_self" | "last_admin" }
> {
  if (id === actorId) return { error: "cannot_delete_self" }

  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${ADMIN_LOCK_ID})`)

    const [existing] = await tx
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, id))
    if (!existing) return { error: "not_found" as const }

    if (existing.role === "admin") {
      const [admins] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.role, "admin"))
      if ((admins?.count ?? 0) <= 1) return { error: "last_admin" as const }
    }

    await tx.delete(users).where(eq(users.id, id))
    return { ok: true as const }
  })
}

/** Verifies the current password, updates the hash, and signs out other sessions. */
export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: true } | { error: "wrong_password" | "no_account" }> {
  const [account] = await db
    .select({ id: accounts.id, password: accounts.password })
    .from(accounts)
    .where(
      and(eq(accounts.userId, userId), eq(accounts.providerId, "credential"))
    )

  if (!account?.password) return { error: "no_account" }

  const { password: hasher } = await auth.$context
  const isMatch = await hasher.verify({
    hash: account.password,
    password: currentPassword,
  })
  if (!isMatch) return { error: "wrong_password" }

  const nextHash = await hasher.hash(newPassword)
  const currentSession = await auth.api.getSession({
    headers: await headers(),
  })
  const currentToken = currentSession?.session?.token

  await db.transaction(async (tx) => {
    await tx
      .update(accounts)
      .set({ password: nextHash })
      .where(eq(accounts.id, account.id))

    if (currentToken) {
      await tx
        .delete(sessions)
        .where(
          and(eq(sessions.userId, userId), ne(sessions.token, currentToken))
        )
    }
  })

  return { ok: true }
}
