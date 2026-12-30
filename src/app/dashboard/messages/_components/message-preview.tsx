"use client"

import * as React from "react"
import { FileIcon } from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatFileSize, parseAttachmentUrl } from "@/lib/attachments"
import { resolveMentions, type MentionCatalog } from "@/lib/mentions"
import type { MessageValues } from "@/lib/validations/message"

import {
  DiscordMarkdown,
  PreviewLink,
  type MentionNames,
} from "./discord-markdown"

type Embed = NonNullable<MessageValues["embed"]>

export type PreviewAttachment = {
  key: string
  fileName: string
  fileSize: number
  isImage: boolean
  previewUrl?: string
}

type MessagePreviewProps = {
  botName: string
  content: string
  embed: Embed | null
  attachments?: PreviewAttachment[]
  date: string
  time: string
  timezone: string
  catalog: MentionCatalog
  bare?: boolean
}

export function MessagePreview({
  botName,
  content,
  embed,
  attachments = [],
  date,
  time,
  timezone,
  catalog,
  bare = false,
}: MessagePreviewProps) {
  const names = React.useMemo<MentionNames>(
    () => ({
      roles: new Map(catalog.roles.map(({ id, name }) => [id, name])),
      channels: new Map(catalog.channels.map(({ id, name }) => [id, name])),
      members: new Map(
        catalog.members.map(({ id, username }) => [id, username])
      ),
    }),
    [catalog]
  )
  const resolvedContent = React.useMemo(
    () => resolveMentions(content.trim(), catalog),
    [content, catalog]
  )
  const resolvedEmbed = React.useMemo(
    () =>
      embed
        ? {
            ...embed,
            title: resolveMentions(embed.title, catalog),
            description: resolveMentions(embed.description, catalog),
          }
        : null,
    [embed, catalog]
  )
  const markdown = { names, timezone }
  const attachmentsByName = new Map(
    attachments.map((item) => [item.fileName, item])
  )

  // Discord hides attachments that are already rendered inside an embed.
  const usedInEmbed = new Set<string>()
  if (resolvedEmbed) {
    for (const url of [resolvedEmbed.imageUrl, resolvedEmbed.thumbnailUrl]) {
      const refName = parseAttachmentUrl(url.trim())
      if (refName && attachmentsByName.has(refName)) usedInEmbed.add(refName)
    }
  }
  const visibleAttachments = attachments.filter(
    (item) => !usedInEmbed.has(item.fileName)
  )

  const isEmbedEmpty =
    !resolvedEmbed ||
    ![
      resolvedEmbed.title,
      resolvedEmbed.description,
      resolvedEmbed.footer,
      resolvedEmbed.imageUrl,
      resolvedEmbed.thumbnailUrl,
    ].some((value) => value.trim())
  const isEmpty =
    !resolvedContent && isEmbedEmpty && visibleAttachments.length === 0

  const previewBody = (
    <div className="flex gap-3 rounded-md border bg-background p-4 text-sm">
      <Avatar size="lg">
        <AvatarFallback>{botName.charAt(0).toUpperCase()}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="font-semibold">{botName}</span>
          <Badge variant="violet" className="h-4 px-1 py-0 type-micro-cap">
            APP
          </Badge>
          <span className="text-xs text-muted-foreground">
            {[date, time].filter(Boolean).join(" ")}
          </span>
        </div>
        {isEmpty && (
          <p className="text-muted-foreground">
            Your message appears here while you write it.
          </p>
        )}
        {resolvedContent && (
          <DiscordMarkdown {...markdown}>{resolvedContent}</DiscordMarkdown>
        )}
        {resolvedEmbed && !isEmbedEmpty && (
          <EmbedPreview
            embed={resolvedEmbed}
            attachmentsByName={attachmentsByName}
            {...markdown}
          />
        )}
        {visibleAttachments.length > 0 && (
          <AttachmentsPreview attachments={visibleAttachments} />
        )}
      </div>
    </div>
  )

  if (bare) {
    return (
      <div className="flex flex-col gap-3">
        {previewBody}
        <p className="type-caption text-muted-foreground">
          Close to how it looks in Discord. Hover over a spoiler to read it.
        </p>
      </div>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Preview</h2>
        </CardTitle>
        <CardDescription>
          Close to how it looks in Discord. Hover over a spoiler to read it.
        </CardDescription>
      </CardHeader>
      <CardContent>{previewBody}</CardContent>
    </Card>
  )
}

function EmbedPreview({
  embed,
  attachmentsByName,
  ...markdown
}: {
  embed: Embed
  attachmentsByName: Map<string, PreviewAttachment>
  names: MentionNames
  timezone: string
}) {
  const title = embed.title.trim()
  const description = embed.description.trim()
  const footer = embed.footer.trim()
  const url = embed.url.trim()
  const imageUrl = useResolvedImage(embed.imageUrl.trim(), attachmentsByName)
  const thumbnailUrl = useResolvedImage(
    embed.thumbnailUrl.trim(),
    attachmentsByName
  )

  return (
    <div
      className="mt-1 flex flex-col gap-3 rounded-sm border border-l-4 bg-card p-3"
      style={{ borderLeftColor: embed.color }}
    >
      <div className="flex gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {title && (
            <div className="font-semibold">
              {isWebAddress(url) ? (
                <PreviewLink href={url}>{title}</PreviewLink>
              ) : (
                <DiscordMarkdown {...markdown}>{title}</DiscordMarkdown>
              )}
            </div>
          )}
          {description && (
            <DiscordMarkdown {...markdown}>{description}</DiscordMarkdown>
          )}
        </div>
        {thumbnailUrl && (
          <div className="w-16 shrink-0">
            <PreviewImage
              key={thumbnailUrl}
              url={thumbnailUrl}
              alt="Thumbnail"
              className="size-16 object-cover"
            />
          </div>
        )}
      </div>
      {imageUrl && (
        <PreviewImage
          key={imageUrl}
          url={imageUrl}
          alt="Image"
          className="max-h-72 w-full object-contain object-left"
        />
      )}
      {footer && (
        <p className="text-xs wrap-anywhere text-muted-foreground">{footer}</p>
      )}
    </div>
  )
}

function AttachmentsPreview({
  attachments,
}: {
  attachments: PreviewAttachment[]
}) {
  const images = attachments.filter((item) => item.isImage && item.previewUrl)
  const files = attachments.filter((item) => !item.isImage || !item.previewUrl)

  return (
    <div className="mt-1.5 flex flex-col gap-2">
      {images.length > 0 && (
        <div
          className={
            images.length === 1 ? "flex flex-col gap-2" : "grid grid-cols-2 gap-2"
          }
        >
          {images.map((item) => (
            <PreviewImage
              key={item.key}
              url={item.previewUrl!}
              alt={item.fileName}
              className={
                images.length === 1
                  ? "max-h-72 w-full object-contain object-left"
                  : "max-h-40 w-full object-cover"
              }
            />
          ))}
        </div>
      )}
      {files.map((item) => (
        <div
          key={item.key}
          className="flex items-center gap-3 rounded-sm border bg-card px-3 py-2"
        >
          <FileIcon className="size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{item.fileName}</div>
            <div className="text-xs text-muted-foreground">
              {formatFileSize(item.fileSize)}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function PreviewImage({
  url,
  alt,
  className,
}: {
  url: string
  alt: string
  className: string
}) {
  const [isBroken, setIsBroken] = React.useState(false)

  if (isBroken) {
    return (
      <p className="text-xs text-destructive">Can&apos;t load this image.</p>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      referrerPolicy="no-referrer"
      className={`rounded-sm ${className}`}
      onError={() => setIsBroken(true)}
    />
  )
}

function isWebAddress(value: string) {
  return /^https?:\/\/[^\s/]+/i.test(value) && URL.canParse(value)
}

function useResolvedImage(
  value: string,
  attachmentsByName: Map<string, PreviewAttachment>
) {
  const refName = parseAttachmentUrl(value)
  const settledWebUrl = useSettled(refName ? "" : value)

  if (refName) {
    const match = attachmentsByName.get(refName)
    return match?.isImage && match.previewUrl ? match.previewUrl : null
  }
  return isWebAddress(settledWebUrl) ? settledWebUrl : null
}

/**
 * The value once it stops changing, so half-typed links aren't requested. Empty
 * at first: an image rendered on the server could fail before React is ready.
 */
function useSettled(value: string) {
  const [settled, setSettled] = React.useState("")

  React.useEffect(() => {
    const timeout = setTimeout(() => setSettled(value), 500)
    return () => clearTimeout(timeout)
  }, [value])

  return settled
}
