import "server-only"

import { randomBytes } from "node:crypto"

import { desc, eq, sql } from "drizzle-orm"

import { db } from "@/db"
import { catcherHits, catchers } from "@/db/schema"
import { env } from "@/lib/env"
import type { CatcherValues } from "@/lib/validations/catcher"

export type Catcher = typeof catchers.$inferSelect
export type CatcherHit = typeof catcherHits.$inferSelect

export type CatcherListItem = {
  id: string
  name: string
  token: string
  enabled: boolean
  responseStatus: number
  hits: number
  uniqueIps: number
  lastHitAt: Date | null
}

const UNIQUE_VIOLATION = "23505"

export function generateCatcherToken() {
  return randomBytes(8).toString("hex")
}

export function getCatcherUrl(token: string) {
  return new URL(`/c/${token}`, env.BETTER_AUTH_URL).toString()
}

export function getCatcherUrlPrefix() {
  return new URL("/c/", env.BETTER_AUTH_URL).toString()
}

export async function listCatchers(): Promise<CatcherListItem[]> {
  const rows = await db
    .select({
      id: catchers.id,
      name: catchers.name,
      token: catchers.token,
      enabled: catchers.enabled,
      responseStatus: catchers.responseStatus,
      hits: sql<number>`count(${catcherHits.id})::int`,
      uniqueIps: sql<number>`count(distinct ${catcherHits.ip})::int`,
      lastHitAt: sql<string | Date | null>`max(${catcherHits.createdAt})`,
    })
    .from(catchers)
    .leftJoin(catcherHits, eq(catcherHits.catcherId, catchers.id))
    .groupBy(catchers.id)
    .orderBy(
      sql`max(${catcherHits.createdAt}) desc nulls last`,
      desc(catchers.createdAt)
    )

  return rows.map((row) => ({
    ...row,
    lastHitAt: row.lastHitAt ? new Date(row.lastHitAt) : null,
  }))
}

export async function getCatcher(id: string): Promise<Catcher | null> {
  const [catcher] = await db.select().from(catchers).where(eq(catchers.id, id))
  return catcher ?? null
}

export async function getCatcherByToken(
  token: string
): Promise<Catcher | null> {
  const [catcher] = await db
    .select()
    .from(catchers)
    .where(eq(catchers.token, token))
  return catcher ?? null
}

export async function saveCatcher(
  id: string | null,
  data: CatcherValues
): Promise<{ id: string } | { error: "token_taken" | "not_found" }> {
  try {
    const [catcher] = id
      ? await db
          .update(catchers)
          .set(data)
          .where(eq(catchers.id, id))
          .returning({ id: catchers.id })
      : await db
          .insert(catchers)
          .values(data)
          .returning({ id: catchers.id })
    return catcher ?? { error: "not_found" }
  } catch (error) {
    const cause = error instanceof Error ? error.cause : null
    if (cause && (cause as { code?: string }).code === UNIQUE_VIOLATION) {
      return { error: "token_taken" }
    }
    throw error
  }
}

export async function setCatcherEnabled(id: string, enabled: boolean) {
  const updated = await db
    .update(catchers)
    .set({ enabled })
    .where(eq(catchers.id, id))
    .returning({ id: catchers.id })
  return updated.length > 0
}

export async function deleteCatcher(id: string) {
  await db.delete(catchers).where(eq(catchers.id, id))
}

export async function getCatcherStats(catcherId: string) {
  const [row] = await db
    .select({
      totalHits: sql<number>`count(${catcherHits.id})::int`,
      uniqueIps: sql<number>`count(distinct ${catcherHits.ip})::int`,
      lastHitAt: sql<string | Date | null>`max(${catcherHits.createdAt})`,
    })
    .from(catcherHits)
    .where(eq(catcherHits.catcherId, catcherId))

  return {
    totalHits: row?.totalHits ?? 0,
    uniqueIps: row?.uniqueIps ?? 0,
    lastHitAt: row?.lastHitAt ? new Date(row.lastHitAt) : null,
  }
}

/** Newest first. */
export function listCatcherHits(catcherId: string, limit = 200) {
  return db
    .select()
    .from(catcherHits)
    .where(eq(catcherHits.catcherId, catcherId))
    .orderBy(desc(catcherHits.createdAt))
    .limit(limit)
}

export async function recordCatcherHit(
  data: Omit<typeof catcherHits.$inferInsert, "id" | "createdAt">
) {
  await db.insert(catcherHits).values(data)
}

export async function deleteCatcherHit(id: string) {
  await db.delete(catcherHits).where(eq(catcherHits.id, id))
}

export async function clearCatcherHits(catcherId: string) {
  await db.delete(catcherHits).where(eq(catcherHits.catcherId, catcherId))
}
