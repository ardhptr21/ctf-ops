import { migrate } from "drizzle-orm/node-postgres/migrator"

import { db, pool } from "@/db/client"

// Replaces `bun run db:migrate` in production, which has no drizzle-kit.
await migrate(db, { migrationsFolder: "drizzle" })
await pool.end()
console.log("Database is up to date")
