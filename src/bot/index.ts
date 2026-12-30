import { eq, sql } from "drizzle-orm"

import { BotRunner } from "@/bot/runner"
import { MessageScheduler } from "@/bot/scheduler"
import { db, pool } from "@/db/client"
import { bot } from "@/db/schema"
import { isStorageReady } from "@/storage/client"
import { runStorageCleanup } from "@/storage/cleanup"

const SYNC_INTERVAL_MS = 2_000
const RECOVERY_DELAY_MS = 5_000
const STORAGE_CLEANUP_INTERVAL_MS = 10 * 60_000
// Any constant works, as long as nothing else locks on the same number.
const BOT_LOCK_ID = 7_283_002

const shutdown = new AbortController()

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => shutdown.abort())
}

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    if (shutdown.signal.aborted) return resolve()
    const done = () => {
      clearTimeout(timeout)
      shutdown.signal.removeEventListener("abort", done)
      resolve()
    }
    const timeout = setTimeout(done, ms)
    shutdown.signal.addEventListener("abort", done)
  })
}

/**
 * Runs the bot while holding a database lock. Two processes on one token would
 * both answer every command, so a second one waits here until the first ends.
 */
async function runExclusively() {
  const runner = new BotRunner()
  const scheduler = new MessageScheduler()
  const lock = await pool.connect()
  let isLockLost = false
  const onLockLost = () => {
    isLockLost = true
  }
  lock.on("error", onLockLost)

  try {
    let isWaiting = false
    while (!shutdown.signal.aborted) {
      const { rows } = await lock.query<{ acquired: boolean }>(
        "select pg_try_advisory_lock($1) as acquired",
        [BOT_LOCK_ID]
      )
      if (rows[0]?.acquired) break
      if (!isWaiting) console.log("Waiting for another bot process to stop")
      isWaiting = true
      await wait(SYNC_INTERVAL_MS)
    }
    if (shutdown.signal.aborted) return

    await db.insert(bot).values({ id: 1 }).onConflictDoNothing()
    await scheduler.closeInterrupted()
    console.log("Bot process is ready")

    let lastCleanupAt = 0
    let cleanupInFlight: Promise<void> | null = null

    while (!shutdown.signal.aborted && !isLockLost) {
      const [row] = await db.select().from(bot).where(eq(bot.id, 1))
      if (row) await runner.sync(row)
      await db
        .update(bot)
        .set({ ...runner.report, heartbeatAt: sql`now()` })
        .where(eq(bot.id, 1))
      await scheduler.sendDue(runner.onlineClient)

      if (
        isStorageReady &&
        !cleanupInFlight &&
        Date.now() - lastCleanupAt >= STORAGE_CLEANUP_INTERVAL_MS
      ) {
        lastCleanupAt = Date.now()
        cleanupInFlight = runStorageCleanup()
          .then(({ expiredPending, orphanObjects, abortedMultiparts }) => {
            if (expiredPending + orphanObjects + abortedMultiparts > 0) {
              console.log(
                `Storage cleanup removed ${expiredPending} expired pending, ${orphanObjects} orphan object(s), ${abortedMultiparts} stale multipart upload(s)`
              )
            }
          })
          .catch((error) => {
            console.error(
              "Storage cleanup error:",
              error instanceof Error ? error.message : "unknown error"
            )
          })
          .finally(() => {
            cleanupInFlight = null
          })
      }

      await wait(SYNC_INTERVAL_MS)
    }

    if (!isLockLost) {
      await Promise.all([scheduler.finish(), cleanupInFlight])
      await runner.stop()
      await db
        .update(bot)
        .set({
          status: "offline",
          error: null,
          latencyMs: null,
          heartbeatAt: null,
        })
        .where(eq(bot.id, 1))
    }
  } finally {
    // Never stay connected to Discord without the lock.
    await runner.stop()
    lock.off("error", onLockLost)
    // Closing the connection is what releases the lock.
    lock.release(true)
  }
}

while (!shutdown.signal.aborted) {
  try {
    await runExclusively()
  } catch (error) {
    console.error(
      "Bot process error, retrying:",
      error instanceof Error ? (error.cause ?? error) : error
    )
  }
  await wait(RECOVERY_DELAY_MS)
}

await pool.end()
