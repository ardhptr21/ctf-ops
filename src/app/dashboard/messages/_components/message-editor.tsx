import Link from "next/link"
import { InfoIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  getChannelGroups,
  getGuildMembersByIds,
  getRoles,
  SERVER_ERROR_MESSAGES,
} from "@/lib/bot/server"
import { getBotSettings } from "@/lib/bot/settings"
import {
  extractUserMentionIds,
  humanizeMentions,
  type MentionCatalog,
} from "@/lib/mentions"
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
  const referencedUserIds = message
    ? extractUserMentionIds([
        message.content,
        message.embed?.title,
        message.embed?.description,
      ])
    : []

  const [channels, roles, initialMembers, { timezone, testChannelName }, bot] =
    await Promise.all([
      getChannelGroups(),
      getRoles(),
      getGuildMembersByIds(referencedUserIds),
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

  const catalog: MentionCatalog = {
    channels: channels.data.groups.flatMap(({ channels: list }) => list),
    roles,
    members: initialMembers,
  }

  const editableMessage = message
    ? {
        ...message,
        content: humanizeMentions(message.content, catalog),
        embed: message.embed
          ? {
              ...message.embed,
              title: humanizeMentions(message.embed.title, catalog),
              description: humanizeMentions(message.embed.description, catalog),
            }
          : null,
      }
    : undefined

  return (
    <MessageForm
      message={editableMessage}
      botName={bot.name ?? "Bot"}
      isBotOnline={bot.state === "online"}
      testChannelName={testChannelName}
      channelGroups={channels.data.groups}
      roles={roles}
      initialMembers={initialMembers}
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
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  )
}
