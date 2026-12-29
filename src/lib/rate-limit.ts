import "server-only"

const MAX_ENTRIES = 10_000
const PRUNE_INTERVAL_MS = 60_000

const windows = new Map<string, { count: number; resetsAt: number }>()
let lastPruneAt = 0

/**
 * Counts one attempt and returns false when there were too many. Kept in memory,
 * which is enough because a single process serves the dashboard.
 */
export function allowAttempt(key: string, max: number, windowMs: number) {
  const now = Date.now()
  if (now - lastPruneAt >= PRUNE_INTERVAL_MS || windows.size >= MAX_ENTRIES) {
    lastPruneAt = now
    for (const [other, { resetsAt }] of windows) {
      if (resetsAt <= now) windows.delete(other)
    }
  }

  const existing = windows.get(key)
  if (existing && existing.resetsAt > now) {
    existing.count += 1
    return existing.count <= max
  }

  if (!existing && windows.size >= MAX_ENTRIES) {
    const oldest = windows.keys().next().value
    if (oldest !== undefined) windows.delete(oldest)
  }

  windows.set(key, { count: 1, resetsAt: now + windowMs })
  return 1 <= max
}
