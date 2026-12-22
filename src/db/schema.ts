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

import { REPEATS, type MessageValues } from "@/lib/validations/message"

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

/** Holds the password hash, in the row whose `providerId` is "credential". */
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
    /** Round trip to the Discord gateway. Null until it has been measured. */
    latencyMs: integer("latency_ms"),
    heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }),
  },
  (table) => [check("bot_single_row", sql`${table.id} = 1`)]
)

/** One row with the settings that apply to the whole installation. */
export const settings = pgTable(
  "settings",
  {
    id: integer("id").primaryKey().default(1),
    /** IANA name. Schedules are entered and shown in this timezone. */
    timezone: text("timezone").notNull().default("UTC"),
    /** The one Discord server this installation manages. */
    guildId: text("guild_id"),
  },
  (table) => [check("settings_single_row", sql`${table.id} = 1`)]
)

export const scheduledMessages = pgTable("scheduled_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt,
  updatedAt,

  guildId: text("guild_id").notNull(),
  channelId: text("channel_id").notNull(),
  // Names from when the message was saved, so lists don't have to ask Discord.
  channelName: text("channel_name").notNull(),
  categoryName: text("category_name"),

  /** Can be empty when there is an embed. */
  content: text("content").notNull(),
  /** Null for a normal message. */
  embed: jsonb("embed").$type<NonNullable<MessageValues["embed"]>>(),
  allowMentions: boolean("allow_mentions").notNull().default(false),

  // Wall-clock schedule. For repeating messages, `date` is the first day it can
  // be sent.
  date: text("date").notNull(),
  time: text("time").notNull(),
  repeat: text("repeat", { enum: REPEATS }).notNull(),
  weekdays: integer("weekdays").array().notNull(),

  /** Derived from the schedule and the timezone. Null when nothing is left. */
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),
  /** When the last run was due, and how it went. */
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastResult: text("last_result", {
    enum: ["sending", "sent", "missed", "failed"],
  }),
  lastError: text("last_error", {
    enum: [
      "channel_not_found",
      "wrong_server",
      "missing_permission",
      "rejected",
      "interrupted",
      "unavailable",
    ],
  }),
})
