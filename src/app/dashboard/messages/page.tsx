import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { CalendarClockIcon, PaperclipIcon, PlusIcon } from "lucide-react"

import { EmptyState } from "@/components/shared/empty-state"
import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { WEEKDAYS } from "@/config/weekdays"
import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { getBotSettings } from "@/lib/bot/settings"
import { excerptMessage } from "@/lib/mentions"
import {
  listMessages,
  type ScheduledMessageListItem,
} from "@/lib/messages"
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"

import { AutoRefresh } from "../_components/auto-refresh"
import { MessageRowActions } from "./_components/message-row-actions"
import { getMessageStatus, MessageStatus } from "./_components/message-status"

export const metadata: Metadata = {
  title: "Scheduled messages",
}

export default function MessagesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Scheduled messages"
        description="Messages the bot sends to your Discord channels at a set time."
        actions={
          <Button asChild>
            <Link href="/dashboard/messages/new">
              <PlusIcon data-icon="inline-start" />
              New message
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Messages />
      </Suspense>
    </>
  )
}

async function Messages() {
  const user = await requireUser()
  if (!hasFeature(user, "messages")) return <ForbiddenPage />
  const [messages, { timezone, testChannelName }, bot] = await Promise.all([
    listMessages(),
    getSettings(),
    getBotSettings(),
  ])

  return (
    <>
      {bot.state !== "online" && (
        <Alert>
          <CalendarClockIcon aria-hidden />
          <AlertTitle>The bot isn&apos;t online</AlertTitle>
          <AlertDescription>
            Messages that come due while it is offline are marked as missed and
            aren&apos;t sent later.
          </AlertDescription>
        </Alert>
      )}
      {messages.length === 0 ? (
        <EmptyState
          icon={CalendarClockIcon}
          title="No scheduled messages"
          description="Create one and choose the channel and time."
        />
      ) : (
        <Card size="sm" className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Message</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Time ({timezone})</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-5">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {messages.map((message) => (
                <MessageRow
                  key={message.id}
                  message={message}
                  timezone={timezone}
                  isBotOnline={bot.state === "online"}
                  testChannelName={testChannelName}
                />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <AutoRefresh intervalMs={5_000} />
    </>
  )
}

function MessageRow({
  message,
  timezone,
  isBotOnline,
  testChannelName,
}: {
  message: ScheduledMessageListItem
  timezone: string
  isBotOnline: boolean
  testChannelName: string | null
}) {
  const {
    id,
    content,
    embed,
    channelName,
    categoryName,
    attachmentCount,
    firstAttachmentName,
    repeat,
    lastResult,
  } = message
  const text =
    embed?.title ||
    content ||
    embed?.description ||
    firstAttachmentName ||
    "Attachment"
  const preview = excerptMessage(text, 80)
  const shortPreview = preview.slice(0, 60)
  const status = getMessageStatus(message)
  const time = message.nextRunAt ?? message.lastRunAt

  let timeLabel = "–"
  if (time) {
    timeLabel = formatDateTime(time, timezone)
  } else if (status === "draft") {
    timeLabel =
      message.date && message.time
        ? `${message.date} ${message.time}`
        : "Not scheduled"
  } else if (status === "paused") {
    timeLabel =
      message.date && message.time
        ? `${message.date} ${message.time}`
        : "Paused"
  }

  return (
    <TableRow>
      <TableCell className="max-w-72 py-3 pl-5">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{preview}</span>
          {embed && <Badge variant="secondary">Embed</Badge>}
          {attachmentCount > 0 && (
            <Badge variant="outline" className="shrink-0 gap-1">
              <PaperclipIcon className="size-3" aria-hidden />
              {attachmentCount}
            </Badge>
          )}
        </div>
      </TableCell>
      <TableCell>
        <div>#{channelName}</div>
        <div className="text-muted-foreground">
          {categoryName ?? "No category"}
        </div>
      </TableCell>
      <TableCell>
        <div>{timeLabel}</div>
        <div className="text-muted-foreground">{getRepeatLabel(message)}</div>
      </TableCell>
      <TableCell className="max-w-64 whitespace-normal">
        <MessageStatus message={message} />
      </TableCell>
      <TableCell className="pr-5">
        <MessageRowActions
          id={id}
          preview={shortPreview}
          channelName={channelName}
          repeat={repeat}
          status={status}
          lastResult={lastResult}
          isBotOnline={isBotOnline}
          testChannelName={testChannelName}
        />
      </TableCell>
    </TableRow>
  )
}

function getRepeatLabel({ repeat, weekdays }: ScheduledMessageListItem) {
  switch (repeat) {
    case "none":
      return "Once"
    case "daily":
      return "Every day"
    case "weekly":
      return `Every ${WEEKDAYS.filter(({ value }) => weekdays.includes(value))
        .map(({ short }) => short)
        .join(", ")}`
    case "monthly":
      return "Every month"
  }
}
