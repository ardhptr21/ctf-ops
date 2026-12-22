import "server-only"

import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"

import * as schema from "@/db/schema"
import { env } from "@/lib/env"

// Reuse one pool across hot reloads in development.
const globalForDb = globalThis as typeof globalThis & { dbPool?: Pool }

const pool =
  globalForDb.dbPool ?? new Pool({ connectionString: env.DATABASE_URL })

if (process.env.NODE_ENV !== "production") globalForDb.dbPool = pool

export const db = drizzle(pool, { schema })
