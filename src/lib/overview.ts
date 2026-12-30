import "server-only"

import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm"

import { db } from "@/db"
import {
  catcherHits,
  catchers,
  externalAuth,
  participantSessions,
  scheduledMessages,
  users,
  writeupForms,
  writeupSubmissions,
} from "@/db/schema"
import { hasFeature, isAdmin } from "@/lib/auth/permissions"
import { excerptMessage } from "@/lib/mentions"
import type { CurrentUser } from "@/lib/auth/session"

const FEED_LIMIT = 5

export type MessagesOverview = {
  queued: number
  attention: number
  total: number
  upcoming: {
    id: string
    channelName: string
    preview: string
    nextRunAt: Date
  }[]
}

export type WriteupsOverview = {
  submissions: number
  openForms: number
  totalForms: number
  recent: {
    id: string
    formId: string
    formTitle: string
    team: string
    createdAt: Date
  }[]
}

export type CatcherOverview = {
  totalHits: number
  hits24h: number
  activeTraps: number
  recent: {
    id: string
    catcherId: string
    catcherName: string
    method: string
    path: string
    ip: string
    createdAt: Date
  }[]
}

export type IntegrationsOverview = {
  enabled: boolean
  activeSessions: number
}

export type UsersOverview = {
  total: number
  admins: number
  members: number
}

export type OverviewData = {
  messages: MessagesOverview | null
  writeups: WriteupsOverview | null
  catcher: CatcherOverview | null
  integrations: IntegrationsOverview | null
  users: UsersOverview | null
}

async function getMessagesOverview(): Promise<MessagesOverview> {
  const [[counts], upcoming] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        queued: sql<number>`count(*) filter (where ${scheduledMessages.state} = 'active' and ${scheduledMessages.nextRunAt} is not null)::int`,
        attention: sql<number>`count(*) filter (where ${scheduledMessages.lastResult} in ('failed', 'missed'))::int`,
      })
      .from(scheduledMessages),
    db
      .select({
        id: scheduledMessages.id,
        channelName: scheduledMessages.channelName,
        content: scheduledMessages.content,
        embed: scheduledMessages.embed,
        nextRunAt: scheduledMessages.nextRunAt,
      })
      .from(scheduledMessages)
      .where(
        and(
          eq(scheduledMessages.state, "active"),
          isNotNull(scheduledMessages.nextRunAt)
        )
      )
      .orderBy(asc(scheduledMessages.nextRunAt))
      .limit(FEED_LIMIT),
  ])

  return {
    total: counts?.total ?? 0,
    queued: counts?.queued ?? 0,
    attention: counts?.attention ?? 0,
    upcoming: upcoming
      .filter((row): row is typeof row & { nextRunAt: Date } =>
        Boolean(row.nextRunAt)
      )
      .map((row) => ({
        id: row.id,
        channelName: row.channelName,
        preview: excerptMessage(
          row.content.trim() ||
            row.embed?.title?.trim() ||
            row.embed?.description?.trim() ||
            "Attachment-only message"
        ),
        nextRunAt: row.nextRunAt,
      })),
  }
}

async function getWriteupsOverview(): Promise<WriteupsOverview> {
  const [[formCounts], [subCounts], recent] = await Promise.all([
    db
      .select({
        totalForms: sql<number>`count(*)::int`,
        openForms: sql<number>`count(*) filter (where ${writeupForms.opensAt} <= now() and ${writeupForms.closesAt} > now())::int`,
      })
      .from(writeupForms),
    db
      .select({
        submissions: sql<number>`count(*)::int`,
      })
      .from(writeupSubmissions),
    db
      .select({
        id: writeupSubmissions.id,
        formId: writeupSubmissions.formId,
        formTitle: writeupForms.title,
        team: writeupSubmissions.team,
        createdAt: writeupSubmissions.createdAt,
      })
      .from(writeupSubmissions)
      .innerJoin(writeupForms, eq(writeupForms.id, writeupSubmissions.formId))
      .orderBy(desc(writeupSubmissions.createdAt))
      .limit(FEED_LIMIT),
  ])

  return {
    submissions: subCounts?.submissions ?? 0,
    openForms: formCounts?.openForms ?? 0,
    totalForms: formCounts?.totalForms ?? 0,
    recent,
  }
}

async function getCatcherOverview(): Promise<CatcherOverview> {
  const [[trapCounts], [hitCounts], recent] = await Promise.all([
    db
      .select({
        activeTraps: sql<number>`count(*) filter (where ${catchers.enabled})::int`,
      })
      .from(catchers),
    db
      .select({
        totalHits: sql<number>`count(*)::int`,
        hits24h: sql<number>`count(*) filter (where ${catcherHits.createdAt} >= now() - interval '24 hours')::int`,
      })
      .from(catcherHits),
    db
      .select({
        id: catcherHits.id,
        catcherId: catcherHits.catcherId,
        catcherName: catchers.name,
        method: catcherHits.method,
        path: catcherHits.path,
        ip: catcherHits.ip,
        createdAt: catcherHits.createdAt,
      })
      .from(catcherHits)
      .innerJoin(catchers, eq(catchers.id, catcherHits.catcherId))
      .orderBy(desc(catcherHits.createdAt))
      .limit(FEED_LIMIT),
  ])

  return {
    totalHits: hitCounts?.totalHits ?? 0,
    hits24h: hitCounts?.hits24h ?? 0,
    activeTraps: trapCounts?.activeTraps ?? 0,
    recent,
  }
}

async function getIntegrationsOverview(): Promise<IntegrationsOverview> {
  const [[config], [sessionCounts]] = await Promise.all([
    db
      .select({ enabled: externalAuth.enabled })
      .from(externalAuth)
      .where(eq(externalAuth.id, 1)),
    db
      .select({
        activeSessions: sql<number>`count(*) filter (where ${participantSessions.expiresAt} > now())::int`,
      })
      .from(participantSessions),
  ])

  return {
    enabled: config?.enabled ?? false,
    activeSessions: sessionCounts?.activeSessions ?? 0,
  }
}

async function getUsersOverview(): Promise<UsersOverview> {
  const [counts] = await db
    .select({
      total: sql<number>`count(*)::int`,
      admins: sql<number>`count(*) filter (where ${users.role} = 'admin')::int`,
      members: sql<number>`count(*) filter (where ${users.role} = 'member')::int`,
    })
    .from(users)

  return {
    total: counts?.total ?? 0,
    admins: counts?.admins ?? 0,
    members: counts?.members ?? 0,
  }
}

export async function getOverviewData(
  user: CurrentUser
): Promise<OverviewData> {
  const [messages, writeups, catcher, integrations, usersOverview] =
    await Promise.all([
      hasFeature(user, "messages") ? getMessagesOverview() : null,
      hasFeature(user, "writeups") ? getWriteupsOverview() : null,
      hasFeature(user, "catcher") ? getCatcherOverview() : null,
      hasFeature(user, "integrations") ? getIntegrationsOverview() : null,
      isAdmin(user) ? getUsersOverview() : null,
    ])

  return {
    messages,
    writeups,
    catcher,
    integrations,
    users: usersOverview,
  }
}
