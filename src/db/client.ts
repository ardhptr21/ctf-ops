import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"

import * as schema from "@/db/schema"
import { env } from "@/lib/env"

// Reuse one pool across hot reloads in development.
const globalForDb = globalThis as typeof globalThis & { dbPool?: Pool }

function createPool() {
  const pool = new Pool({ connectionString: env.DATABASE_URL })
  // Without a listener, losing an idle connection would crash the process.
  pool.on("error", (error) => {
    console.error("Lost a database connection:", error.message)
  })
  return pool
}

export const pool = globalForDb.dbPool ?? createPool()

if (process.env.NODE_ENV !== "production") globalForDb.dbPool = pool

export const db = drizzle(pool, { schema })
