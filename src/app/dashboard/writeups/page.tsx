import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { FileTextIcon, PencilIcon, PlusIcon } from "lucide-react"

import { DeleteButton } from "@/components/shared/delete-button"
import { EmptyState } from "@/components/shared/empty-state"
import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { Highlight } from "@/components/shared/highlight"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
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
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import { listForms } from "@/lib/writeups"

import { AutoRefresh } from "../_components/auto-refresh"
import { FormStateBadge } from "./_components/form-state-badge"
import { StorageAlert } from "./_components/storage-alert"
import { deleteFormAction } from "./actions"

export const metadata: Metadata = {
  title: "Writeups",
}

export default function WriteupsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Writeups"
        description="Public forms where teams upload their writeups, one for each CTF."
        actions={
          <Button asChild>
            <Link href="/dashboard/writeups/new">
              <PlusIcon data-icon="inline-start" />
              New form
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <WriteupForms />
      </Suspense>
    </>
  )
}

async function WriteupForms() {
  const user = await requireUser()
  if (!hasFeature(user, "writeups")) return <ForbiddenPage />
  const [forms, { timezone }] = await Promise.all([listForms(), getSettings()])

  return (
    <>
      <StorageAlert />
      {forms.length === 0 ? (
        <EmptyState
          icon={FileTextIcon}
          title="No writeup forms"
          description="Create one, choose when it opens and closes, then share its link."
        />
      ) : (
        <Card size="sm" className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Form</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Opens ({timezone})</TableHead>
                <TableHead>Closes ({timezone})</TableHead>
                <TableHead>Teams</TableHead>
                <TableHead className="pr-5">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {forms.map(
                ({ id, title, slug, opensAt, closesAt, requireAuth, teams }) => (
                  <TableRow key={id}>
                    <TableCell className="max-w-72 py-3 pl-5">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/writeups/${id}`}
                          className="truncate font-medium underline-offset-4 hover:underline"
                        >
                          {title}
                        </Link>
                        {requireAuth && (
                          <Badge variant="outline" className="shrink-0">
                            rCTF auth
                          </Badge>
                        )}
                      </div>
                      <div className="truncate text-muted-foreground">
                        /writeups/{slug}
                      </div>
                    </TableCell>
                  <TableCell>
                    <FormStateBadge form={{ opensAt, closesAt }} />
                  </TableCell>
                  <TableCell>{formatDateTime(opensAt, timezone)}</TableCell>
                  <TableCell>{formatDateTime(closesAt, timezone)}</TableCell>
                  <TableCell>{teams}</TableCell>
                  <TableCell className="pr-5">
                    <div className="flex justify-end gap-1">
                      <Button asChild variant="ghost" size="icon-sm">
                        <Link
                          href={`/dashboard/writeups/${id}/edit`}
                          aria-label={`Edit "${title}"`}
                        >
                          <PencilIcon />
                        </Link>
                      </Button>
                      <DeleteButton
                        label={`Delete "${title}"`}
                        title="Delete this form?"
                        description={getDeleteWarning(title, teams)}
                        successMessage="Form deleted"
                        action={deleteFormAction.bind(null, id)}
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
      <AutoRefresh intervalMs={15_000} />
    </>
  )
}

function getDeleteWarning(title: string, teams: number) {
  if (teams === 0) {
    return (
      <>
        <Highlight>{title}</Highlight> and its public page will be deleted.
      </>
    )
  }
  const owners = teams === 1 ? "1 team" : `${teams} teams`
  return (
    <>
      <Highlight>{title}</Highlight> and all writeups from{" "}
      <Highlight>{owners}</Highlight> will be deleted. This can&apos;t be
      undone.
    </>
  )
}
