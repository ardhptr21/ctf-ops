import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ExternalLinkIcon, InboxIcon, InfoIcon, PencilIcon } from "lucide-react"
import { z } from "zod"

import { CopyButton } from "@/components/shared/copy-button"
import { EmptyState } from "@/components/shared/empty-state"
import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { formatFileSize } from "@/lib/attachments"
import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { getExternalAuthSettings } from "@/lib/external-auth/settings"
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import {
  getForm,
  getPublicLink,
  listSubmissions,
  type WriteupSubmission,
} from "@/lib/writeups"

import { AutoRefresh } from "../../_components/auto-refresh"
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
  const user = await requireUser()
  if (!hasFeature(user, "writeups")) return <ForbiddenPage />
  const id = z.uuid().safeParse((await params).id)
  const form = id.success ? await getForm(id.data) : null
  if (!form) notFound()

  const [submissions, { timezone }, externalAuth] = await Promise.all([
    listSubmissions(form.id),
    getSettings(),
    getExternalAuthSettings(),
  ])
  const link = getPublicLink(form.slug)
  const teams = groupByTeam(submissions, timezone)

  return (
    <>
      <StorageAlert />
      {form.requireAuth && !externalAuth.enabled && (
        <Alert>
          <InfoIcon aria-hidden />
          <AlertTitle>rCTF External Auth isn&apos;t enabled</AlertTitle>
          <AlertDescription>
            This form requires rCTF sign-in. Enable it in{" "}
            <Link
              href="/dashboard/integrations"
              className="underline underline-offset-4"
            >
              Integrations
            </Link>{" "}
            so teams can submit.
          </AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-3">
            <h2 className="wrap-anywhere">{form.title}</h2>
            <FormStateBadge form={form} />
            {form.requireAuth && <Badge variant="outline">rCTF auth</Badge>}
          </CardTitle>
          <CardDescription>
            From {formatDateTime(form.opensAt, timezone)} to{" "}
            {formatDateTime(form.closesAt, timezone)} ({timezone})
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <CopyButton
            value={link}
            icon="link"
            label="Copy link"
            successMessage="Link copied"
            errorMessage="Couldn't copy the link."
          />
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

/** Expects the newest first. Groups by rCTF ID when verified, else team name. */
function groupByTeam(submissions: WriteupSubmission[], timezone: string) {
  const teams = new Map<string, TeamSubmissions>()
  for (const { id, team, email, externalUserId, createdAt, fileSize } of submissions) {
    const submission = {
      id,
      team,
      email: email || "–",
      submittedAt: formatDateTime(createdAt, timezone),
      size: formatFileSize(fileSize),
    }
    const key = externalUserId ? `rctf:${externalUserId}` : team.toLowerCase()
    const group = teams.get(key)
    if (group) group.earlier.push(submission)
    else teams.set(key, { key, latest: submission, earlier: [] })
  }
  return [...teams.values()]
}
