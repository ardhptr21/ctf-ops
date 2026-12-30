import Link from "next/link"
import { InfoIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  getChannelGroups,
  getRoles,
  SERVER_ERROR_MESSAGES,
} from "@/lib/bot/server"
import { getBotSettings } from "@/lib/bot/settings"
import type { ScheduledMessageWithAttachments } from "@/lib/messages"
import { getToday } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import { isStorageReady } from "@/storage"

import { MessageForm } from "./message-form"
import { MESSAGE_GRID } from "./message-grid"

type MessageEditorProps = {
  message?: ScheduledMessageWithAttachments
}

/** Loads what the form needs from Discord. Call `requireUser()` before it. */
export async function MessageEditor({ message }: MessageEditorProps) {
  const [channels, roles, { timezone, testChannelName }, bot] =
    await Promise.all([
      getChannelGroups(),
      getRoles(),
      getSettings(),
      getBotSettings(),
    ])

  if (!channels.ok) {
    return (
      <div className="flex max-w-2xl flex-col items-start gap-4">
        <Alert>
          <InfoIcon aria-hidden />
          <AlertTitle>The channels can&apos;t be loaded</AlertTitle>
          <AlertDescription>
            {SERVER_ERROR_MESSAGES[channels.error]}
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline">
          <Link href="/dashboard/bot">Bot settings</Link>
        </Button>
      </div>
    )
  }

  return (
    <MessageForm
      message={message}
      botName={bot.name ?? "Bot"}
      isBotOnline={bot.state === "online"}
      testChannelName={testChannelName}
      channelGroups={channels.data.groups}
      roles={roles}
      timezone={timezone}
      today={getToday(timezone)}
      isStorageReady={isStorageReady}
    />
  )
}

export function MessageEditorSkeleton() {
  return (
    <div role="status" className={MESSAGE_GRID}>
      <span className="sr-only">Loading</span>
      <Skeleton className="h-96 w-full rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  )
}
