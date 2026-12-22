import "server-only"

const windows = new Map<string, { count: number; resetsAt: number }>()

/**
 * Counts one attempt and returns false when there were too many. Kept in memory,
 * which is enough because a single process serves the dashboard.
 */
export function allowAttempt(key: string, max: number, windowMs: number) {
  const now = Date.now()
  for (const [other, { resetsAt }] of windows) {
    if (resetsAt <= now) windows.delete(other)
  }

  const current = windows.get(key) ?? { count: 0, resetsAt: now + windowMs }
  current.count += 1
  windows.set(key, current)
  return current.count <= max
}
