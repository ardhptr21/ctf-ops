"use client"

import * as React from "react"
import Link from "next/link"
import {
  FlaskConicalIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  RotateCwIcon,
  SendIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ConfirmButton } from "@/components/shared/confirm-button"
import { DeleteButton } from "@/components/shared/delete-button"
import { Highlight } from "@/components/shared/highlight"
import { Button } from "@/components/ui/button"
import type { ScheduledMessageListItem } from "@/lib/messages"

import {
  deleteMessageAction,
  pauseMessageAction,
  resumeMessageAction,
  sendMessageNowAction,
  sendTestMessageAction,
} from "../actions"
import type { MessageDisplayStatus } from "./message-status"

type MessageRowActionsProps = {
  id: string
  preview: string
  channelName: string
  repeat: ScheduledMessageListItem["repeat"]
  status: MessageDisplayStatus
  lastResult: ScheduledMessageListItem["lastResult"]
  isBotOnline: boolean
  testChannelName: string | null
}

export function MessageRowActions({
  id,
  preview,
  channelName,
  repeat,
  status,
  lastResult,
  isBotOnline,
  testChannelName,
}: MessageRowActionsProps) {
  const [isToggling, startToggle] = React.useTransition()
  const isSending = status === "sending"
  const isRetry =
    status === "failed" ||
    status === "missed" ||
    (status === "scheduled" &&
      (lastResult === "failed" || lastResult === "missed"))
  const isResend = status === "sent"

  function handlePause() {
    startToggle(async () => {
      const result = await pauseMessageAction(id)
      if ("error" in result) toast.error(result.error)
      else toast.success("Message paused")
    })
  }

  function handleResume() {
    startToggle(async () => {
      const result = await resumeMessageAction(id)
      if ("error" in result) toast.error(result.error)
      else toast.success(result.message)
    })
  }

  let sendTitle = "Send this message now?"
  let sendConfirm = "Send now"
  let sendDescription: React.ReactNode = (
    <>
      This will send <Highlight>{preview}</Highlight> to{" "}
      <Highlight>#{channelName}</Highlight> right away.
    </>
  )
  if (isRetry) {
    sendTitle = "Retry this message?"
    sendConfirm = "Retry now"
    sendDescription = (
      <>
        This will send <Highlight>{preview}</Highlight> to{" "}
        <Highlight>#{channelName}</Highlight> right away.
        {repeat !== "none" ? " Its repeating schedule won't change." : ""}
      </>
    )
  } else if (isResend) {
    sendTitle = "Resend this message?"
    sendConfirm = "Resend"
    sendDescription = (
      <>
        This will send another copy of <Highlight>{preview}</Highlight> to{" "}
        <Highlight>#{channelName}</Highlight> right away.
      </>
    )
  } else if (status === "scheduled" && repeat === "none") {
    sendDescription = (
      <>
        This will send <Highlight>{preview}</Highlight> to{" "}
        <Highlight>#{channelName}</Highlight> right away instead of waiting for
        its scheduled time.
      </>
    )
  } else if (repeat !== "none") {
    sendDescription = (
      <>
        This will send a copy of <Highlight>{preview}</Highlight> to{" "}
        <Highlight>#{channelName}</Highlight> right away. Its repeating schedule
        won&apos;t change.
      </>
    )
  }

  const sendLabel = isRetry
    ? `Retry "${preview}"`
    : isResend
      ? `Resend "${preview}"`
      : `Send "${preview}" now`

  return (
    <div className="flex justify-end gap-1">
      <ConfirmButton
        title="Send a test copy?"
        description={
          <>
            This will send <Highlight>{preview}</Highlight> to{" "}
            <Highlight>#{testChannelName ?? "test-channel"}</Highlight> without
            changing its schedule. Mentions are muted.
          </>
        }
        confirmLabel="Send test"
        pendingLabel="Sending…"
        confirmVariant="default"
        successMessage={`Test sent to #${testChannelName ?? "test-channel"}`}
        action={sendTestMessageAction.bind(null, id)}
        trigger={
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={!testChannelName}
            aria-label={`Send test of "${preview}"`}
            title={
              testChannelName
                ? `Send test to #${testChannelName}`
                : "Set a test channel in Bot settings"
            }
          >
            <FlaskConicalIcon />
          </Button>
        }
      />

      {!isSending && (
        <ConfirmButton
          title={sendTitle}
          description={sendDescription}
          confirmLabel={sendConfirm}
          pendingLabel="Sending…"
          confirmVariant="default"
          successMessage={`Sending to #${channelName}…`}
          action={sendMessageNowAction.bind(null, id)}
          trigger={
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={!isBotOnline}
              aria-label={sendLabel}
              title={
                isBotOnline
                  ? isRetry
                    ? "Retry now"
                    : isResend
                      ? "Resend"
                      : "Send now"
                  : "Bot is offline"
              }
            >
              {isRetry || isResend ? <RotateCwIcon /> : <SendIcon />}
            </Button>
          }
        />
      )}

      {status === "scheduled" && (
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={isToggling}
          aria-label={`Pause "${preview}"`}
          title="Pause schedule"
          onClick={handlePause}
        >
          <PauseIcon />
        </Button>
      )}

      {status === "paused" && (
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={isToggling}
          aria-label={`Resume "${preview}"`}
          title="Resume schedule"
          onClick={handleResume}
        >
          <PlayIcon />
        </Button>
      )}

      <Button asChild variant="ghost" size="icon-sm">
        <Link
          href={`/dashboard/messages/${id}`}
          aria-label={`Edit "${preview}"`}
          title="Edit"
        >
          <PencilIcon />
        </Link>
      </Button>

      <DeleteButton
        label={`Delete "${preview}"`}
        title="Delete this message?"
        description={
          <>
            <Highlight>{preview}</Highlight> won&apos;t be sent any more.
            Messages already in Discord stay there.
          </>
        }
        successMessage="Message deleted"
        action={deleteMessageAction.bind(null, id)}
      />
    </div>
  )
}
