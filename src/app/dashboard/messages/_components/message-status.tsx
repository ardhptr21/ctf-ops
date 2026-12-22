import { StatusBadge } from "@/components/shared/status-badge"
import type { ScheduledMessage } from "@/lib/messages"
import { ON_TIME_MS } from "@/lib/schedule"

const ERROR_MESSAGES: Record<
  NonNullable<ScheduledMessage["lastError"]>,
  string
> = {
  channel_not_found: "The channel no longer exists.",
  wrong_server: "The channel isn't in the server chosen in Bot settings.",
  missing_permission: "The bot isn't allowed to write in this channel.",
  rejected: "Discord rejected the message. Check its text and links.",
  interrupted:
    "The bot stopped while sending. Check the channel, it may have arrived.",
  unavailable: "Couldn't reach Discord.",
}

function getStatus({ nextRunAt, lastResult }: ScheduledMessage) {
  if (!nextRunAt) return lastResult ?? "missed"
  // Only happens while the bot process isn't running to mark it itself.
  return Date.now() - nextRunAt.getTime() >= ON_TIME_MS ? "missed" : "scheduled"
}

export function MessageStatus({ message }: { message: ScheduledMessage }) {
  const { lastResult, lastError } = message
  const status = getStatus(message)

  let note = lastError && ERROR_MESSAGES[lastError]
  if (status === "scheduled" && lastResult === "missed") {
    note = "Missed last time."
  } else if (status === "scheduled" && note) {
    note = `Failed last time. ${note}`
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge status={status} />
      {note && <span className="text-muted-foreground">{note}</span>}
    </div>
  )
}
