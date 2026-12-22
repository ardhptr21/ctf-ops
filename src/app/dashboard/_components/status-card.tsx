import { ExternalLinkIcon } from "lucide-react"

import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { BotSettings } from "@/lib/bot/settings"
import { env } from "@/lib/env"

import { BotSwitch } from "./bot-switch"

const ERROR_MESSAGES: Record<NonNullable<BotSettings["error"]>, string> = {
  invalid_token:
    "Discord rejected the token. It may have been reset. Save a new one.",
  unreadable_token:
    "The saved token can't be read because ENCRYPTION_KEY changed. Save the token again.",
  connection_failed:
    "Couldn't connect to Discord. The bot keeps trying automatically.",
}

function getMessage(settings: BotSettings) {
  if (!settings.hasToken) return "Save a bot token, then turn the bot on."
  if (!settings.isProcessRunning) {
    return "The bot process isn't running, so this switch has no effect yet. Start it on the server with: bun run start:bot"
  }
  if (settings.error) return ERROR_MESSAGES[settings.error]

  switch (settings.state) {
    case "online":
      return "The bot is connected to Discord."
    case "connecting":
      return "Connecting to Discord."
    case "stopping":
      return "Disconnecting from Discord."
    default:
      return "The bot is turned off."
  }
}

function getInviteUrl(applicationId: string) {
  const url = new URL("https://discord.com/oauth2/authorize")
  url.searchParams.set("client_id", applicationId)
  url.searchParams.set("scope", "bot applications.commands")
  if (env.DISCORD_GUILD_ID) {
    url.searchParams.set("guild_id", env.DISCORD_GUILD_ID)
  }
  return url.toString()
}

type StatusCardProps = {
  settings: BotSettings
  /** Extra links or buttons next to "Add to server". */
  children?: React.ReactNode
}

export function StatusCard({ settings, children }: StatusCardProps) {
  const { state, name, applicationId, enabled, hasToken } = settings

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-3">
          <h2>{name ?? "Bot"}</h2>
          {state === "stopping" ? (
            <StatusBadge status="connecting">Turning off</StatusBadge>
          ) : (
            <StatusBadge status={state} />
          )}
        </CardTitle>
        <CardDescription role="status">{getMessage(settings)}</CardDescription>
        <CardAction>
          <BotSwitch enabled={enabled} disabled={!hasToken} />
        </CardAction>
      </CardHeader>
      {(applicationId || children) && (
        <CardContent className="flex flex-wrap gap-3">
          {children}
          {applicationId && (
            <Button asChild variant="outline" size="sm">
              <a
                href={getInviteUrl(applicationId)}
                target="_blank"
                rel="noreferrer"
              >
                Add to server
                <ExternalLinkIcon data-icon="inline-end" />
              </a>
            </Button>
          )}
        </CardContent>
      )}
    </Card>
  )
}
