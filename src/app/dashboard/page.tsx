import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import {
  ActivityIcon,
  CalendarClockIcon,
  FileTextIcon,
  LockIcon,
  PlugIcon,
  RadarIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react"

import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { FEATURES, hasFeature, isAdmin } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { getBotSettings, type BotSettings } from "@/lib/bot/settings"
import {
  getOverviewData,
  type CatcherOverview,
  type MessagesOverview,
  type WriteupsOverview,
} from "@/lib/overview"
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import { cn } from "@/lib/utils"

import { AutoRefresh } from "./_components/auto-refresh"
import { StatusCard } from "./_components/status-card"

export const metadata: Metadata = {
  title: "Overview",
}

const BOT_GRID = "grid gap-6 lg:grid-cols-[2fr_1fr]"

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Overview"
        description="Live status and activity across your workspace."
      />
      <Suspense fallback={<OverviewSkeleton />}>
        <OverviewContent />
      </Suspense>
    </>
  )
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`
}

async function OverviewContent() {
  const user = await requireUser()
  const hasAnyAccess =
    isAdmin(user) || FEATURES.some((feature) => hasFeature(user, feature))

  if (!hasAnyAccess) {
    return (
      <EmptyState
        icon={LockIcon}
        title="No features assigned yet"
        description="Ask an admin to grant your account access to one or more features."
      />
    )
  }

  const canSeeBot = hasFeature(user, "bot")
  const needsSettings =
    hasFeature(user, "messages") ||
    hasFeature(user, "writeups") ||
    hasFeature(user, "catcher") ||
    hasFeature(user, "settings")

  const [botSettings, overview, workspaceSettings] = await Promise.all([
    canSeeBot ? getBotSettings() : null,
    getOverviewData(user),
    needsSettings ? getSettings() : null,
  ])

  const timezone = workspaceSettings?.timezone ?? "UTC"

  const stats: React.ReactNode[] = []
  if (overview.messages) {
    const { queued, attention, total } = overview.messages
    stats.push(
      <StatCard
        key="messages"
        label="Queued messages"
        icon={CalendarClockIcon}
        value={queued}
        hint={
          attention > 0
            ? `${pluralize(attention, "message")} failed or missed`
            : `${pluralize(total, "message")} total`
        }
      />
    )
  }
  if (overview.writeups) {
    const { submissions, openForms, totalForms } = overview.writeups
    stats.push(
      <StatCard
        key="writeups"
        label="Writeup submissions"
        icon={FileTextIcon}
        value={submissions}
        hint={
          openForms > 0
            ? `${pluralize(openForms, "open form")} of ${totalForms}`
            : totalForms > 0
              ? `${pluralize(totalForms, "form")}, none open`
              : "No forms yet"
        }
      />
    )
  }
  if (overview.catcher) {
    const { totalHits, hits24h, activeTraps } = overview.catcher
    stats.push(
      <StatCard
        key="catcher"
        label="Catcher hits"
        icon={RadarIcon}
        value={totalHits}
        hint={`${hits24h} in last 24h · ${pluralize(activeTraps, "active trap")}`}
      />
    )
  }
  if (overview.integrations) {
    const { enabled, activeSessions } = overview.integrations
    stats.push(
      <StatCard
        key="integrations"
        label="Participant sessions"
        icon={PlugIcon}
        value={activeSessions}
        hint={enabled ? "rCTF external auth on" : "External auth off"}
      />
    )
  }
  if (overview.users) {
    const { total, admins, members } = overview.users
    stats.push(
      <StatCard
        key="users"
        label="Dashboard users"
        icon={UsersIcon}
        value={total}
        hint={`${pluralize(admins, "admin")} · ${pluralize(members, "member")}`}
      />
    )
  }

  const feeds: { key: string; node: React.ReactNode }[] = []
  if (overview.messages) {
    feeds.push({
      key: "messages",
      node: (
        <UpcomingMessagesCard
          data={overview.messages}
          timezone={timezone}
        />
      ),
    })
  }
  if (overview.writeups) {
    feeds.push({
      key: "writeups",
      node: (
        <RecentWriteupsCard data={overview.writeups} timezone={timezone} />
      ),
    })
  }
  if (overview.catcher) {
    feeds.push({
      key: "catcher",
      node: (
        <RecentCatcherHitsCard data={overview.catcher} timezone={timezone} />
      ),
    })
  }

  const hasContent = Boolean(botSettings) || stats.length > 0 || feeds.length > 0

  return (
    <div className="flex flex-col gap-6">
      {botSettings && (
        <div className={BOT_GRID}>
          <StatusCard settings={botSettings}>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/bot">Bot settings</Link>
            </Button>
          </StatusCard>
          <LatencyCard settings={botSettings} />
          <AutoRefresh intervalMs={3_000} />
        </div>
      )}

      {stats.length > 0 && (
        <div
          className={cn(
            "grid gap-4 sm:grid-cols-2",
            stats.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
          )}
        >
          {stats}
        </div>
      )}

      {feeds.length > 0 && (
        <div
          className={cn(
            "grid gap-6",
            feeds.length >= 2 && "lg:grid-cols-2"
          )}
        >
          {feeds.map((feed, index) => (
            <div
              key={feed.key}
              className={cn(
                "min-w-0",
                feeds.length === 3 && index === 2 && "lg:col-span-2"
              )}
            >
              {feed.node}
            </div>
          ))}
        </div>
      )}

      {!hasContent && workspaceSettings && (
        <Card size="sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SettingsIcon
                className="size-4 text-muted-foreground"
                aria-hidden
              />
              Workspace configuration
            </CardTitle>
            <CardDescription>
              Timezone is set to {workspaceSettings.timezone}.
              {workspaceSettings.guildId
                ? " A Discord server is selected."
                : " No Discord server selected yet."}
            </CardDescription>
            <CardAction>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/settings">Open settings</Link>
              </Button>
            </CardAction>
          </CardHeader>
        </Card>
      )}
    </div>
  )
}

function UpcomingMessagesCard({
  data,
  timezone,
}: {
  data: MessagesOverview
  timezone: string
}) {
  return (
    <Card size="sm" className="h-full min-w-0">
      <CardHeader>
        <CardTitle>Upcoming messages</CardTitle>
        <CardDescription>Next scheduled sends ({timezone})</CardDescription>
        <CardAction>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/messages">View all</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {data.upcoming.length === 0 ? (
          <p className="type-caption text-muted-foreground">
            No upcoming messages queued.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {data.upcoming.map((item) => (
              <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                <Link
                  href={`/dashboard/messages/${item.id}`}
                  className="flex items-start justify-between gap-4 rounded-sm outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      #{item.channelName}
                    </p>
                    <p className="type-caption truncate text-muted-foreground">
                      {item.preview}
                    </p>
                  </div>
                  <span className="type-caption shrink-0 text-muted-foreground tabular-nums">
                    {formatDateTime(item.nextRunAt, timezone)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function RecentWriteupsCard({
  data,
  timezone,
}: {
  data: WriteupsOverview
  timezone: string
}) {
  return (
    <Card size="sm" className="h-full min-w-0">
      <CardHeader>
        <CardTitle>Recent writeups</CardTitle>
        <CardDescription>Latest team submissions ({timezone})</CardDescription>
        <CardAction>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/writeups">View all</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {data.recent.length === 0 ? (
          <p className="type-caption text-muted-foreground">
            No writeups submitted yet.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {data.recent.map((item) => (
              <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                <Link
                  href={`/dashboard/writeups/${item.formId}`}
                  className="flex items-start justify-between gap-4 rounded-sm outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{item.team}</p>
                    <p className="type-caption truncate text-muted-foreground">
                      {item.formTitle}
                    </p>
                  </div>
                  <span className="type-caption shrink-0 text-muted-foreground tabular-nums">
                    {formatDateTime(item.createdAt, timezone)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function RecentCatcherHitsCard({
  data,
  timezone,
}: {
  data: CatcherOverview
  timezone: string
}) {
  return (
    <Card size="sm" className="h-full min-w-0">
      <CardHeader>
        <CardTitle>Recent catcher hits</CardTitle>
        <CardDescription>Latest canary requests ({timezone})</CardDescription>
        <CardAction>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/catcher">View all</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {data.recent.length === 0 ? (
          <p className="type-caption text-muted-foreground">
            No hits recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {data.recent.map((hit) => (
              <li key={hit.id} className="py-2.5 first:pt-0 last:pb-0">
                <Link
                  href={`/dashboard/catcher/${hit.catcherId}`}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-sm outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/60"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Badge variant="outline" className="font-mono text-xs">
                      {hit.method}
                    </Badge>
                    <span className="truncate text-sm font-medium">
                      {hit.catcherName}
                    </span>
                    {hit.path && (
                      <span className="type-caption truncate font-mono text-muted-foreground">
                        /{hit.path}
                      </span>
                    )}
                  </div>
                  <div className="type-caption flex shrink-0 items-center gap-3 text-muted-foreground tabular-nums">
                    <span className="font-mono">{hit.ip}</span>
                    <span>{formatDateTime(hit.createdAt, timezone)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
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

function OverviewSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Loading</span>
      <div className={BOT_GRID}>
        <Skeleton className="h-38 w-full rounded-xl" />
        <Skeleton className="h-38 w-full rounded-xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </div>
  )
}
