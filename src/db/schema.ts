import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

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
