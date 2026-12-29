import { StatusBadge } from "@/components/shared/status-badge"
import type { ScheduledMessage } from "@/lib/messages"
import { ON_TIME_MS } from "@/lib/schedule"

export type MessageDisplayStatus =
  | "draft"
  | "paused"
  | "scheduled"
  | "sending"
  | "sent"
  | "missed"
  | "failed"

const ERROR_MESSAGES: Record<
  NonNullable<ScheduledMessage["lastError"]>,
  string
> = {
  channel_not_found: "The channel no longer exists.",
  wrong_server: "The channel isn't in the server chosen in Bot settings.",
  missing_permission: "The bot isn't allowed to write in this channel.",
  file_too_large: "The attachments are too large for this server.",
  attachment_unavailable: "Couldn't load the attached files from storage.",
  rejected: "Discord rejected the message. Check its text and links.",
  interrupted:
    "The bot stopped while sending. Check the channel, it may have arrived.",
  unavailable: "Couldn't reach Discord.",
}

export function getMessageStatus({
  state,
  nextRunAt,
  sendNowAt,
  lastResult,
}: ScheduledMessage): MessageDisplayStatus {
  const now = Date.now()
  if (
    lastResult === "sending" ||
    (sendNowAt !== null && now - sendNowAt.getTime() < ON_TIME_MS)
  ) {
    return "sending"
  }
  if (state === "draft") return "draft"
  if (state === "paused") return "paused"
  if (!nextRunAt) return lastResult ?? "missed"
  return now - nextRunAt.getTime() >= ON_TIME_MS ? "missed" : "scheduled"
}

export function MessageStatus({ message }: { message: ScheduledMessage }) {
  const { lastResult, lastError } = message
  const status = getMessageStatus(message)

  let note = lastError && ERROR_MESSAGES[lastError]
  if (status === "sending" || status === "draft") {
    note = null
  } else if (
    (status === "scheduled" || status === "paused") &&
    lastResult === "missed"
  ) {
    note = "Missed last time."
  } else if ((status === "scheduled" || status === "paused") && note) {
    note = `Failed last time. ${note}`
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge status={status} />
      {note && <span className="text-muted-foreground">{note}</span>}
    </div>
  )
}
