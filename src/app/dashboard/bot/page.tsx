import { Suspense } from "react"
import type { Metadata } from "next"

import { PageHeader } from "@/components/shared/page-header"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { requireUser } from "@/lib/auth/session"
import { getBotSettings } from "@/lib/bot/settings"

import { AutoRefresh } from "../_components/auto-refresh"
import { StatusCard } from "../_components/status-card"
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
  await requireUser()
  const settings = await getBotSettings()

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <StatusCard settings={settings} />
      <Card>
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

function SettingsSkeleton() {
  return (
    <div role="status" className="flex max-w-2xl flex-col gap-6">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-38 w-full rounded-xl" />
      <Skeleton className="h-91 w-full rounded-xl" />
    </div>
  )
}
