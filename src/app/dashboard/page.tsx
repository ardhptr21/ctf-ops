import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ActivityIcon } from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { requireUser } from "@/lib/auth/session"
import { getBotSettings, type BotSettings } from "@/lib/bot/settings"

import { AutoRefresh } from "./_components/auto-refresh"
import { StatusCard } from "./_components/status-card"

export const metadata: Metadata = {
  title: "Overview",
}

const GRID = "grid gap-6 lg:grid-cols-[2fr_1fr]"

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Overview"
        description="See whether your Discord bot is running, and turn it on or off."
      />
      <Suspense fallback={<StatusSkeleton />}>
        <BotStatus />
      </Suspense>
    </>
  )
}

async function BotStatus() {
  await requireUser()
  const settings = await getBotSettings()

  return (
    <div className={GRID}>
      <StatusCard settings={settings}>
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard/bot">Bot settings</Link>
        </Button>
      </StatusCard>
      <LatencyCard settings={settings} />
      <AutoRefresh intervalMs={3_000} />
    </div>
  )
}

function LatencyCard({ settings }: { settings: BotSettings }) {
  const { state, latencyMs } = settings

  let hint = "Discord response time"
  if (state !== "online") hint = "Shown while online"
  else if (latencyMs === null) hint = "Measuring, up to a minute"

  return (
    <StatCard
      label="Latency"
      icon={ActivityIcon}
      value={latencyMs === null ? "–" : `${latencyMs} ms`}
      hint={hint}
    />
  )
}

function StatusSkeleton() {
  return (
    <div role="status" className={GRID}>
      <span className="sr-only">Loading</span>
      <Skeleton className="h-38 w-full rounded-xl" />
      <Skeleton className="h-38 w-full rounded-xl" />
    </div>
  )
}
