import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  ActivityIcon,
  ClockIcon,
  GlobeIcon,
  InboxIcon,
  PencilIcon,
} from "lucide-react"
import { z } from "zod"

import { CopyButton } from "@/components/shared/copy-button"
import { EmptyState } from "@/components/shared/empty-state"
import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
  getCatcher,
  getCatcherStats,
  getCatcherUrl,
  listCatcherHits,
} from "@/lib/catcher"
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"

import { AutoRefresh } from "../../_components/auto-refresh"
import { CatcherToggle } from "../_components/catcher-toggle"
import { ClearHitsButton } from "../_components/clear-hits-button"
import { HitTable } from "../_components/hit-table"

export const metadata: Metadata = {
  title: "Catcher trap",
}

type CatcherDetailPageProps = PageProps<"/dashboard/catcher/[id]">

export default function CatcherDetailPage({ params }: CatcherDetailPageProps) {
  return (
    <>
      <PageHeader eyebrow="Catcher" title="Trap details" />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <CatcherDetail params={params} />
      </Suspense>
    </>
  )
}

async function CatcherDetail({
  params,
}: Pick<CatcherDetailPageProps, "params">) {
  const user = await requireUser()
  if (!hasFeature(user, "catcher")) return <ForbiddenPage />
  const id = z.uuid().safeParse((await params).id)
  const catcher = id.success ? await getCatcher(id.data) : null
  if (!catcher) notFound()

  const [stats, hits, { timezone }] = await Promise.all([
    getCatcherStats(catcher.id),
    listCatcherHits(catcher.id),
    getSettings(),
  ])
  const url = getCatcherUrl(catcher.token)

  const hitRows = hits.map((hit) => ({
    id: hit.id,
    time: formatDateTime(hit.createdAt, timezone),
    method: hit.method,
    ip: hit.ip,
    path: hit.path,
    query: hit.query,
    userAgent: hit.userAgent,
    headers: hit.headers,
    body: hit.body,
    bodyTruncated: hit.bodyTruncated,
  }))

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-3">
            <h2 className="wrap-anywhere">{catcher.name}</h2>
            <StatusBadge status={catcher.enabled ? "active" : "paused"} />
            <Badge variant="outline" className="font-mono">
              HTTP {catcher.responseStatus} · {catcher.responseContentType}
            </Badge>
          </CardTitle>
          {catcher.notes && (
            <CardDescription className="wrap-anywhere whitespace-pre-wrap">
              {catcher.notes}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="rounded-md border bg-background px-3 py-2 font-mono text-sm break-all">
            {url}
          </div>
          <div className="flex flex-wrap gap-3">
            <CopyButton
              value={url}
              icon="link"
              label="Copy URL"
              successMessage="Catcher URL copied"
              errorMessage="Couldn't copy the URL."
            />
            <CatcherToggle id={catcher.id} enabled={catcher.enabled} />
            <Button asChild variant="outline">
              <Link href={`/dashboard/catcher/${catcher.id}/edit`}>
                <PencilIcon data-icon="inline-start" />
                Edit
              </Link>
            </Button>
            <ClearHitsButton
              catcherId={catcher.id}
              catcherName={catcher.name}
              hitCount={stats.totalHits}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total hits"
          value={stats.totalHits}
          icon={ActivityIcon}
          hint={
            stats.totalHits > hits.length
              ? `Showing latest ${hits.length}`
              : undefined
          }
        />
        <StatCard
          label="Unique IPs"
          value={stats.uniqueIps}
          icon={GlobeIcon}
        />
        <StatCard
          label={`Last hit (${timezone})`}
          value={
            stats.lastHitAt ? (
              <span className="type-heading-sm">
                {formatDateTime(stats.lastHitAt, timezone)}
              </span>
            ) : (
              "–"
            )
          }
          icon={ClockIcon}
        />
      </div>

      {hitRows.length === 0 ? (
        <EmptyState
          icon={InboxIcon}
          title="No hits yet"
          description="Requests to this trap URL appear here automatically."
        />
      ) : (
        <HitTable hits={hitRows} timezone={timezone} />
      )}
      <AutoRefresh intervalMs={5_000} />
    </>
  )
}
