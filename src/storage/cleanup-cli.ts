import { pool } from "@/db/client"
import { isStorageReady } from "@/storage/client"
import { runStorageCleanup } from "@/storage/cleanup"

if (!isStorageReady) {
  console.log("S3 storage is not configured; nothing to clean up.")
  await pool.end()
  process.exit(0)
}

try {
  const result = await runStorageCleanup()
  console.log(
    `Storage cleanup complete: ${result.expiredPending} expired pending, ${result.orphanObjects} orphan object(s), ${result.abortedMultiparts} stale multipart upload(s).`
  )
} finally {
  await pool.end()
}
