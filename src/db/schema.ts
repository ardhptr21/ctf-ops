import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"

import { USER_ROLES, type Feature } from "@/lib/auth/permissions"
import { CATCHER_CONTENT_TYPES } from "@/lib/validations/catcher"
import { EXTERNAL_AUTH_PROVIDERS } from "@/lib/validations/external-auth"
import {
  MESSAGE_STATES,
  REPEATS,
  type MessageValues,
} from "@/lib/validations/message"

const createdAt = timestamp("created_at", { withTimezone: true })
  .notNull()
  .defaultNow()

const updatedAt = timestamp("updated_at", { withTimezone: true })
  .notNull()
  .defaultNow()
  .$onUpdate(() => new Date())

// The four tables below are required by Better Auth. Keep the property names.

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role", { enum: USER_ROLES }).notNull().default("member"),
  features: text("features").array().$type<Feature[]>().notNull().default([]),
  createdAt,
  updatedAt,
})

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt,
    updatedAt,
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)]
)

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    password: text("password"),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    createdAt,
    updatedAt,
  },
  (table) => [index("accounts_user_id_idx").on(table.userId)]
)

export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt,
    updatedAt,
  },
  (table) => [index("verifications_identifier_idx").on(table.identifier)]
)

/**
 * One row that holds what the dashboard wants the bot to do and what the bot
 * process last reported. Each side only writes its own columns.
 */
export const bot = pgTable(
  "bot",
  {
    id: integer("id").primaryKey().default(1),

    // Written by the dashboard. Every change also increments `revision`.
    tokenEncrypted: text("token_encrypted"),
    applicationId: text("application_id"),
    name: text("name"),
    enabled: boolean("enabled").notNull().default(false),
    revision: integer("revision").notNull().default(0),

    // Written by the bot process.
    status: text("status", {
      enum: ["offline", "connecting", "online", "error"],
    })
      .notNull()
      .default("offline"),
    error: text("error", {
      enum: ["invalid_token", "unreadable_token", "connection_failed"],
    }),
    /** The revision that `status` and `error` describe. */
    appliedRevision: integer("applied_revision").notNull().default(0),
    latencyMs: integer("latency_ms"),
    heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }),
  },
  (table) => [check("bot_single_row", sql`${table.id} = 1`)]
)

export const settings = pgTable(
  "settings",
  {
    id: integer("id").primaryKey().default(1),
    timezone: text("timezone").notNull().default("UTC"),
    guildId: text("guild_id"),
    testChannelId: text("test_channel_id"),
    testChannelName: text("test_channel_name"),
  },
  (table) => [check("settings_single_row", sql`${table.id} = 1`)]
)

export const scheduledMessages = pgTable("scheduled_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt,
  updatedAt,

  guildId: text("guild_id").notNull(),
  channelId: text("channel_id").notNull(),
  channelName: text("channel_name").notNull(),
  categoryName: text("category_name"),

  content: text("content").notNull(),
  embed: jsonb("embed").$type<NonNullable<MessageValues["embed"]>>(),
  allowMentions: boolean("allow_mentions").notNull().default(false),

  // Wall-clock schedule. For repeating messages, `date` is the first day it can
  // be sent. May be empty on drafts or immediate-only messages.
  date: text("date").notNull(),
  time: text("time").notNull(),
  repeat: text("repeat", { enum: REPEATS }).notNull(),
  weekdays: integer("weekdays").array().notNull(),

  state: text("state", { enum: MESSAGE_STATES }).notNull().default("active"),
  /** Derived from the schedule and the timezone. Null when nothing is left. */
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),
  /** Queued immediate send or retry, claimed by the bot on its next tick. */
  sendNowAt: timestamp("send_now_at", { withTimezone: true }),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastResult: text("last_result", {
    enum: ["sending", "sent", "missed", "failed"],
  }),
  lastError: text("last_error", {
    enum: [
      "channel_not_found",
      "wrong_server",
      "missing_permission",
      "file_too_large",
      "attachment_unavailable",
      "rejected",
      "interrupted",
      "unavailable",
    ],
  }),
})

export const scheduledMessageAttachments = pgTable(
  "scheduled_message_attachments",
  {
    // Also names the file in storage.
    id: uuid("id").primaryKey(),
    createdAt,

    messageId: uuid("message_id")
      .notNull()
      .references(() => scheduledMessages.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    contentType: text("content_type").notNull(),
    fileSize: integer("file_size").notNull(),
    position: integer("position").notNull(),
  },
  (table) => [
    index("scheduled_message_attachments_message_id_idx").on(table.messageId),
  ]
)

export const writeupForms = pgTable("writeup_forms", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt,
  updatedAt,

  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull(),
  opensAt: timestamp("opens_at", { withTimezone: true }).notNull(),
  closesAt: timestamp("closes_at", { withTimezone: true }).notNull(),
  maxFileMb: integer("max_file_mb").notNull(),
  maxVersions: integer("max_versions").notNull().default(3),
  requireAuth: boolean("require_auth").notNull().default(false),
})

export const writeupSubmissions = pgTable(
  "writeup_submissions",
  {
    // Also names the file in storage.
    id: uuid("id").primaryKey(),
    createdAt,

    formId: uuid("form_id")
      .notNull()
      .references(() => writeupForms.id, { onDelete: "cascade" }),
    team: text("team").notNull(),
    email: text("email").notNull(),
    externalUserId: text("external_user_id"),
    fileSize: integer("file_size").notNull(),
  },
  (table) => [index("writeup_submissions_form_id_idx").on(table.formId)]
)

export const catchers = pgTable("catchers", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt,
  updatedAt,

  name: text("name").notNull(),
  notes: text("notes").notNull().default(""),
  token: text("token").notNull().unique(),
  enabled: boolean("enabled").notNull().default(true),
  responseStatus: integer("response_status").notNull().default(200),
  responseContentType: text("response_content_type", {
    enum: CATCHER_CONTENT_TYPES,
  })
    .notNull()
    .default("text/plain"),
  responseBody: text("response_body").notNull().default(""),
})

export const catcherHits = pgTable(
  "catcher_hits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt,

    catcherId: uuid("catcher_id")
      .notNull()
      .references(() => catchers.id, { onDelete: "cascade" }),
    method: text("method").notNull(),
    ip: text("ip").notNull(),
    path: text("path").notNull().default(""),
    query: text("query").notNull().default(""),
    userAgent: text("user_agent").notNull().default(""),
    headers: jsonb("headers")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    body: text("body").notNull().default(""),
    bodyTruncated: boolean("body_truncated").notNull().default(false),
  },
  (table) => [
    index("catcher_hits_catcher_created_idx").on(
      table.catcherId,
      table.createdAt
    ),
  ]
)

/** Singleton configuration for participant external sign-in (separate from admin auth). */
export const externalAuth = pgTable(
  "external_auth",
  {
    id: integer("id").primaryKey().default(1),
    provider: text("provider", { enum: EXTERNAL_AUTH_PROVIDERS })
      .notNull()
      .default("rctf"),
    enabled: boolean("enabled").notNull().default(false),
    baseUrl: text("base_url"),
    clientId: text("client_id"),
    clientSecretEncrypted: text("client_secret_encrypted"),
    updatedAt,
  },
  (table) => [check("external_auth_single_row", sql`${table.id} = 1`)]
)

/** Participant sessions authenticated via External Auth (isolated from Better Auth). */
export const participantSessions = pgTable(
  "participant_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: text("token_hash").notNull().unique(),
    provider: text("provider", { enum: EXTERNAL_AUTH_PROVIDERS })
      .notNull()
      .default("rctf"),
    externalUserId: text("external_user_id").notNull(),
    teamName: text("team_name").notNull(),
    email: text("email").notNull().default(""),
    division: text("division"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt,
  },
  (table) => [
    index("participant_sessions_expires_at_idx").on(table.expiresAt),
    index("participant_sessions_external_user_idx").on(table.externalUserId),
  ]
)

export const UPLOAD_PURPOSES = ["writeup", "message_attachment"] as const
export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number]

/**
 * Tracks browser-direct presigned S3 uploads until they are verified and
 * committed to a writeup submission or scheduled message attachment. Expired
 * rows are swept from both S3 and this table by the background cleaner.
 */
export const pendingUploads = pgTable(
  "pending_uploads",
  {
    id: uuid("id").primaryKey(),
    key: text("key").notNull().unique(),
    purpose: text("purpose", { enum: UPLOAD_PURPOSES }).notNull(),
    ownerKey: text("owner_key").notNull(),
    fileName: text("file_name").notNull(),
    contentType: text("content_type").notNull(),
    expectedSize: integer("expected_size").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt,
  },
  (table) => [
    index("pending_uploads_expires_at_idx").on(table.expiresAt),
    index("pending_uploads_owner_key_idx").on(table.ownerKey),
  ]
)
