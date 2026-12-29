import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { PencilIcon, PlusIcon, RadarIcon } from "lucide-react"

import { CopyButton } from "@/components/shared/copy-button"
import { DeleteButton } from "@/components/shared/delete-button"
import { EmptyState } from "@/components/shared/empty-state"
import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { Highlight } from "@/components/shared/highlight"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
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
import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { getCatcherUrl, listCatchers } from "@/lib/catcher"
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"

import { AutoRefresh } from "../_components/auto-refresh"
import { deleteCatcherAction } from "./actions"

export const metadata: Metadata = {
  title: "Catcher",
}

export default function CatcherPage() {
  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Catcher"
        description="Canary URLs to place in challenge prompt injections and log requests from AI agents."
        actions={
          <Button asChild>
            <Link href="/dashboard/catcher/new">
              <PlusIcon data-icon="inline-start" />
              New trap
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Catchers />
      </Suspense>
    </>
  )
}

async function Catchers() {
  const user = await requireUser()
  if (!hasFeature(user, "catcher")) return <ForbiddenPage />
  const [catchers, { timezone }] = await Promise.all([
    listCatchers(),
    getSettings(),
  ])

  return (
    <>
      {catchers.length === 0 ? (
        <EmptyState
          icon={RadarIcon}
          title="No catcher traps"
          description="Create a trap for a challenge, embed its URL in a prompt injection, and inspect hits here."
        />
      ) : (
        <Card size="sm" className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Trap</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Response</TableHead>
                <TableHead>Hits</TableHead>
                <TableHead>Unique IPs</TableHead>
                <TableHead>Last hit ({timezone})</TableHead>
                <TableHead className="pr-5">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {catchers.map(
                ({
                  id,
                  name,
                  token,
                  enabled,
                  responseStatus,
                  hits,
                  uniqueIps,
                  lastHitAt,
                }) => (
                  <TableRow key={id}>
                    <TableCell className="max-w-72 py-3 pl-5">
                      <Link
                        href={`/dashboard/catcher/${id}`}
                        className="block truncate font-medium underline-offset-4 hover:underline"
                      >
                        {name}
                      </Link>
                      <div className="truncate font-mono text-muted-foreground">
                        /c/{token}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={enabled ? "active" : "paused"} />
                    </TableCell>
                    <TableCell className="font-mono">
                      {responseStatus}
                    </TableCell>
                    <TableCell className="tabular-nums">{hits}</TableCell>
                    <TableCell className="tabular-nums">{uniqueIps}</TableCell>
                    <TableCell>
                      {lastHitAt ? formatDateTime(lastHitAt, timezone) : "–"}
                    </TableCell>
                    <TableCell className="pr-5">
                      <div className="flex justify-end gap-1">
                        <CopyButton
                          value={getCatcherUrl(token)}
                          compact
                          label={`Copy URL for "${name}"`}
                          successMessage="Catcher URL copied"
                          errorMessage="Couldn't copy the URL."
                        />
                        <Button asChild variant="ghost" size="icon-sm">
                          <Link
                            href={`/dashboard/catcher/${id}/edit`}
                            aria-label={`Edit "${name}"`}
                          >
                            <PencilIcon />
                          </Link>
                        </Button>
                        <DeleteButton
                          label={`Delete "${name}"`}
                          title="Delete this trap?"
                          description={getDeleteWarning(name, hits)}
                          successMessage="Trap deleted"
                          action={deleteCatcherAction.bind(null, id)}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                )
              )}
            </TableBody>
          </Table>
        </Card>
      )}
      <AutoRefresh intervalMs={10_000} />
    </>
  )
}

function getDeleteWarning(name: string, hits: number) {
  if (hits === 0) {
    return (
      <>
        <Highlight>{name}</Highlight> and its URL will be deleted.
      </>
    )
  }
  const count = hits === 1 ? "1 logged hit" : `${hits} logged hits`
  return (
    <>
      <Highlight>{name}</Highlight> and all <Highlight>{count}</Highlight> will
      be deleted. This can&apos;t be undone.
    </>
  )
}
