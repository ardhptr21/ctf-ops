import { Suspense } from "react"
import type { Metadata } from "next"

import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import {
  getChannelGroups,
  getServers,
  SERVER_ERROR_MESSAGES,
} from "@/lib/bot/server"
import { getBotSettings } from "@/lib/bot/settings"
import { getSettings } from "@/lib/settings"
import { cn } from "@/lib/utils"

import { AutoRefresh } from "../_components/auto-refresh"
import { StatusCard } from "../_components/status-card"
import { ServerForm } from "./_components/server-form"
import { TestChannelForm } from "./_components/test-channel-form"
import { TokenForm } from "./_components/token-form"

export const metadata: Metadata = {
  title: "Bot settings",
}

export default function BotSettingsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Configuration"
        title="Bot settings"
        description="Connect your Discord bot and turn it on or off."
      />
      <Suspense fallback={<SettingsSkeleton />}>
        <Settings />
      </Suspense>
    </>
  )
}

async function Settings() {
  const user = await requireUser()
  if (!hasFeature(user, "bot")) return <ForbiddenPage />
  const settings = await getBotSettings()

  return (
    <div className={cn("grid gap-6", settings.hasToken && "lg:grid-cols-2")}>
      <StatusCard settings={settings} />
      {settings.hasToken && <ServerCard />}
      {settings.hasToken && <TestChannelCard />}
      <Card className="col-span-full">
        <CardHeader>
          <CardTitle>
            <h2>Bot token</h2>
          </CardTitle>
          <CardDescription>
            In the{" "}
            <a
              href="https://discord.com/developers/applications"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4"
            >
              Discord Developer Portal
            </a>
            , open your application, go to Bot and choose Reset Token. The token
            is stored encrypted and never shown again.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TokenForm hasToken={settings.hasToken} />
        </CardContent>
      </Card>
      <AutoRefresh intervalMs={3_000} />
    </div>
  )
}

async function ServerCard() {
  const [servers, { guildId }] = await Promise.all([
    getServers(),
    getSettings(),
  ])

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Discord server</h2>
        </CardTitle>
        <CardDescription>
          The bot works in this one server. Messages already scheduled for
          another server won&apos;t be sent.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {servers.ok ? (
          <ServerForm
            serverId={
              servers.data.find(({ id }) => id === guildId)?.id ?? null
            }
            servers={servers.data}
          />
        ) : (
          <p role="status">{SERVER_ERROR_MESSAGES[servers.error]}</p>
        )}
      </CardContent>
    </Card>
  )
}

async function TestChannelCard() {
  const [channels, { testChannelId }] = await Promise.all([
    getChannelGroups(),
    getSettings(),
  ])

  return (
    <Card className="col-span-full">
      <CardHeader>
        <CardTitle>
          <h2>Test channel</h2>
        </CardTitle>
        <CardDescription>
          Global destination for &ldquo;Send test&rdquo; on scheduled messages.
          Mentions are muted in test sends so you can check embeds and files
          safely.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {channels.ok ? (
          <TestChannelForm
            key={`${channels.data.guildId}:${testChannelId ?? "none"}`}
            channelId={
              channels.data.groups
                .flatMap(({ channels: list }) => list)
                .find(({ id }) => id === testChannelId)?.id ?? null
            }
            groups={channels.data.groups}
          />
        ) : (
          <p role="status" className="text-muted-foreground">
            {SERVER_ERROR_MESSAGES[channels.error]}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function SettingsSkeleton() {
  return (
    <div role="status" className="grid gap-6 lg:grid-cols-2">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="col-span-full h-91 rounded-xl" />
    </div>
  )
}
