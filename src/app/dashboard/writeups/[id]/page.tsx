import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ExternalLinkIcon, InboxIcon, PencilIcon } from "lucide-react"
import { z } from "zod"

import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { requireUser } from "@/lib/auth/session"
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import {
  getForm,
  getPublicLink,
  listSubmissions,
  type WriteupSubmission,
} from "@/lib/writeups"

import { AutoRefresh } from "../../_components/auto-refresh"
import { CopyLinkButton } from "../_components/copy-link-button"
import { FormStateBadge } from "../_components/form-state-badge"
import { StorageAlert } from "../_components/storage-alert"
import {
  SubmissionTable,
  type TeamSubmissions,
} from "../_components/submission-table"

export const metadata: Metadata = {
  title: "Writeup submissions",
}

type SubmissionsPageProps = PageProps<"/dashboard/writeups/[id]">

export default function SubmissionsPage({ params }: SubmissionsPageProps) {
  return (
    <>
      <PageHeader eyebrow="Writeups" title="Submissions" />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Submissions params={params} />
      </Suspense>
    </>
  )
}

async function Submissions({ params }: Pick<SubmissionsPageProps, "params">) {
  await requireUser()
  const id = z.uuid().safeParse((await params).id)
  const form = id.success ? await getForm(id.data) : null
  if (!form) notFound()

  const [submissions, { timezone }] = await Promise.all([
    listSubmissions(form.id),
    getSettings(),
  ])
  const link = getPublicLink(form.slug)
  const teams = groupByTeam(submissions, timezone)

  return (
    <>
      <StorageAlert />
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-3">
            <h2 className="wrap-anywhere">{form.title}</h2>
            <FormStateBadge form={form} />
          </CardTitle>
          <CardDescription>
            From {formatDateTime(form.opensAt, timezone)} to{" "}
            {formatDateTime(form.closesAt, timezone)} ({timezone})
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <CopyLinkButton url={link} />
          <Button asChild variant="outline">
            <a href={link} target="_blank" rel="noreferrer">
              <ExternalLinkIcon data-icon="inline-start" />
              Open page
            </a>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/dashboard/writeups/${form.id}/edit`}>
              <PencilIcon data-icon="inline-start" />
              Edit
            </Link>
          </Button>
        </CardContent>
      </Card>
      {teams.length === 0 ? (
        <EmptyState
          icon={InboxIcon}
          title="No writeups yet"
          description="They appear here as soon as a team submits one."
        />
      ) : (
        <SubmissionTable teams={teams} timezone={timezone} />
      )}
      <AutoRefresh intervalMs={15_000} />
    </>
  )
}

/** Expects the newest first. Team names match whatever their case. */
function groupByTeam(submissions: WriteupSubmission[], timezone: string) {
  const teams = new Map<string, TeamSubmissions>()
  for (const { id, team, email, createdAt, fileSize } of submissions) {
    const submission = {
      id,
      team,
      email,
      submittedAt: formatDateTime(createdAt, timezone),
      size: formatSize(fileSize),
    }
    const key = team.toLowerCase()
    const group = teams.get(key)
    if (group) group.earlier.push(submission)
    else teams.set(key, { key, latest: submission, earlier: [] })
  }
  return [...teams.values()]
}

function formatSize(bytes: number) {
  const megabytes = bytes / 1024 / 1024
  if (megabytes < 0.1) return `${Math.ceil(bytes / 1024)} KB`
  return `${megabytes.toFixed(1)} MB`
}
