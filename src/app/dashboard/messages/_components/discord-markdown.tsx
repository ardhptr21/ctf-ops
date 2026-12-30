import * as React from "react"
import { parse } from "discord-markdown-parser"

type MarkdownNode = {
  type: string
  content?: string | MarkdownNode[]
  level?: number
  target?: string
  id?: string
  name?: string
  timestamp?: string
}

export type MentionNames = {
  roles: Map<string, string>
  channels: Map<string, string>
  members: Map<string, string>
}

type DiscordMarkdownProps = {
  children: string
  names: MentionNames
  timezone: string
}

export function DiscordMarkdown({
  children,
  names,
  timezone,
}: DiscordMarkdownProps) {
  // "extended" includes [text](link), which bots can use in every message.
  const nodes = React.useMemo(
    () => parse(markBullets(children), "extended") as MarkdownNode[],
    [children]
  )

  function render(content: MarkdownNode["content"]): React.ReactNode {
    if (!Array.isArray(content)) return content
    return content.map((node, index) => {
      if (node.type === "br" && content[index - 1]?.type === "codeBlock") {
        return null
      }
      return <React.Fragment key={index}>{renderNode(node)}</React.Fragment>
    })
  }

  function renderNode(node: MarkdownNode): React.ReactNode {
    const { type, content, target = "", id = "", name = "" } = node
    switch (type) {
      case "br":
        return <br />
      case "strong":
        return <strong className="font-bold">{render(content)}</strong>
      case "em":
        return <em>{render(content)}</em>
      case "underline":
        return <u>{render(content)}</u>
      case "strikethrough":
        return <s>{render(content)}</s>
      case "spoiler":
        return (
          <span className="rounded-xs bg-muted-foreground text-transparent transition-colors hover:bg-secondary hover:text-foreground">
            {render(content)}
          </span>
        )
      case "inlineCode":
        return (
          <code className="rounded-xs bg-secondary px-1 py-0.5 text-[85%]">
            {render(content)}
          </code>
        )
      case "codeBlock":
        return (
          <pre className="my-1 overflow-x-auto rounded-sm border bg-secondary p-2 text-[85%]">
            <code>{render(content)}</code>
          </pre>
        )
      case "blockQuote":
        return (
          <blockquote className="border-l-4 pl-3">{render(content)}</blockquote>
        )
      case "heading":
        return (
          <div
            data-level={node.level}
            className="mt-2 mb-1 font-bold first:mt-0 data-[level=1]:text-2xl data-[level=2]:text-xl data-[level=3]:text-base"
          >
            {render(content)}
          </div>
        )
      case "subtext":
        return (
          <div className="text-xs text-muted-foreground">{render(content)}</div>
        )
      case "link":
      case "url":
      case "autolink":
        // Anything other than a web address, such as javascript:, stays text.
        if (!/^https?:\/\//i.test(target)) return render(content)
        return <PreviewLink href={target}>{render(content)}</PreviewLink>
      case "everyone":
      case "here":
        return <Mention>@{type}</Mention>
      case "role":
        return <Mention>@{names.roles.get(id) ?? "unknown-role"}</Mention>
      case "channel":
        return <Mention>#{names.channels.get(id) ?? "unknown"}</Mention>
      case "user":
        return <Mention>@{names.members.get(id) ?? "user"}</Mention>
      case "slashCommand":
        return <Mention>/{name}</Mention>
      case "timestamp":
        return (
          <span className="rounded-xs bg-secondary px-0.5">
            {formatTimestamp(node.timestamp, timezone)}
          </span>
        )
      case "emoji":
        return `:${name}:`
      case "twemoji":
        return name
      default:
        return render(content)
    }
  }

  return <div className="whitespace-pre-wrap wrap-anywhere">{render(nodes)}</div>
}

/** The parser doesn't know lists. Code blocks are left as they are. */
function markBullets(text: string) {
  return text
    .split(/(```[\s\S]*?```)/)
    .map((part) =>
      part.startsWith("```") ? part : part.replace(/^( *)[-*] (?=\S)/gm, "$1• ")
    )
    .join("")
}

const timestampFormatters = new Map<string, Intl.DateTimeFormat>()

function formatTimestamp(timestamp: string | undefined, timeZone: string) {
  const date = new Date(Number(timestamp) * 1000)
  if (Number.isNaN(date.getTime())) return "Invalid date"
  let formatter = timestampFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      dateStyle: "long",
      timeStyle: "short",
    })
    timestampFormatters.set(timeZone, formatter)
  }
  return formatter.format(date)
}

function Mention({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-xs bg-violet/30 px-0.5 font-medium">
      {children}
    </span>
  )
}

export function PreviewLink({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-2"
    >
      {children}
    </a>
  )
}
