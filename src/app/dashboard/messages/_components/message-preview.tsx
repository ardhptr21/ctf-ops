"use client"

import * as React from "react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { MessageValues } from "@/lib/validations/message"

import {
  DiscordMarkdown,
  PreviewLink,
  type MentionNames,
} from "./discord-markdown"

type Embed = NonNullable<MessageValues["embed"]>

type MessagePreviewProps = {
  botName: string
  content: string
  /** Null for a normal message. */
  embed: Embed | null
  /** When it is sent, as entered in the form. */
  date: string
  time: string
  timezone: string
  names: MentionNames
}

export function MessagePreview({
  botName,
  content,
  embed,
  date,
  time,
  timezone,
  names,
}: MessagePreviewProps) {
  const markdown = { names, timezone }
  const isEmbedEmpty =
    !embed ||
    ![
      embed.title,
      embed.description,
      embed.footer,
      embed.imageUrl,
      embed.thumbnailUrl,
    ].some((value) => value.trim())
  const isEmpty = !content.trim() && isEmbedEmpty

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
      <CardContent>
        <div className="flex gap-3 rounded-md border bg-background p-4 text-sm">
          <Avatar size="lg">
            <AvatarFallback>{botName.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2">
              <span className="font-semibold">{botName}</span>
              <Badge variant="violet" className="h-4 px-1 py-0 text-[10px]">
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
            {content.trim() && (
              <DiscordMarkdown {...markdown}>{content.trim()}</DiscordMarkdown>
            )}
            {embed && !isEmbedEmpty && (
              <EmbedPreview embed={embed} {...markdown} />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function EmbedPreview({
  embed,
  ...markdown
}: {
  embed: Embed
  names: MentionNames
  timezone: string
}) {
  const title = embed.title.trim()
  const description = embed.description.trim()
  const footer = embed.footer.trim()
  const url = embed.url.trim()
  const imageUrl = useSettled(embed.imageUrl.trim())
  const thumbnailUrl = useSettled(embed.thumbnailUrl.trim())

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
        {isWebAddress(thumbnailUrl) && (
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
      {isWebAddress(imageUrl) && (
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
    // The image can be on any site, so next/image can't optimize it.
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
