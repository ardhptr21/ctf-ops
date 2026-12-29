import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import {
  CalendarClockIcon,
  CircleAlertIcon,
  ExternalLinkIcon,
  FileTextIcon,
  LockIcon,
  LogInIcon,
} from "lucide-react"

import { ParticipantSignOutButton } from "@/app/auth/rctf/_components/sign-out-button"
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
import {
  getParticipantSession,
  getRctfSignInUrl,
} from "@/lib/external-auth/session"
import { getExternalAuthSettings } from "@/lib/external-auth/settings"
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import {
  getFormBySlug,
  getFormState,
  listParticipantSubmissions,
} from "@/lib/writeups"
import { isStorageReady } from "@/storage"

import { UploadForm } from "./_components/upload-form"

type WriteupPageProps = PageProps<"/writeups/[slug]">

export async function generateMetadata({
  params,
}: WriteupPageProps): Promise<Metadata> {
  const form = await getFormBySlug((await params).slug)
  return {
    title: form?.title ?? "Writeups",
    description: "Submit your writeup.",
    robots: { index: false },
  }
}

export default function WriteupPage({ params }: WriteupPageProps) {
  return (
    <Suspense
      fallback={<Skeleton className="h-96 w-full max-w-lg rounded-xl" />}
    >
      <Writeup params={params} />
    </Suspense>
  )
}

async function Writeup({ params }: Pick<WriteupPageProps, "params">) {
  const { slug } = await params
  const [form, { timezone }] = await Promise.all([
    getFormBySlug(slug),
    getSettings(),
  ])
  if (!form) notFound()

  const state = getFormState(form)
  const opens = `${formatDateTime(form.opensAt, timezone)} (${timezone})`
  const closes = `${formatDateTime(form.closesAt, timezone)} (${timezone})`

  const [participant, externalAuth] =
    form.requireAuth && state !== "upcoming"
      ? await Promise.all([
          getParticipantSession(),
          getExternalAuthSettings(),
        ])
      : [null, null]

  const history = participant
    ? await listParticipantSubmissions(form.id, participant.externalUserId)
    : []

  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <CardTitle>
          <h1 className="wrap-anywhere">{form.title}</h1>
        </CardTitle>
        {state === "open" && (
          <CardDescription>Open until {closes}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {form.description && (
          <p className="wrap-anywhere whitespace-pre-line">
            {form.description}
          </p>
        )}
        {state === "upcoming" && (
          <Alert>
            <CalendarClockIcon aria-hidden />
            <AlertTitle>Submissions aren&apos;t open yet</AlertTitle>
            <AlertDescription>They open on {opens}.</AlertDescription>
          </Alert>
        )}
        {state === "open" && !form.requireAuth && (
          <UploadForm
            slug={form.slug}
            maxFileMb={form.maxFileMb}
            maxVersions={form.maxVersions}
          />
        )}
        {state === "open" && form.requireAuth && !externalAuth?.enabled && (
          <Alert>
            <CircleAlertIcon aria-hidden />
            <AlertTitle>Sign-in isn&apos;t available</AlertTitle>
            <AlertDescription>
              Ask an organizer to enable rCTF sign-in.
            </AlertDescription>
          </Alert>
        )}
        {state === "open" &&
          form.requireAuth &&
          externalAuth?.enabled &&
          !participant && (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                Sign in with your rCTF team account to submit a writeup.
              </p>
              <Button asChild className="w-full">
                <a href={getRctfSignInUrl(`/writeups/${form.slug}`)}>
                  <LogInIcon data-icon="inline-start" />
                  Sign in with rCTF
                </a>
              </Button>
            </div>
          )}
        {state === "open" &&
          form.requireAuth &&
          externalAuth?.enabled &&
          participant && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-background px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">
                    {participant.teamName}
                  </div>
                  {participant.email && (
                    <div className="truncate type-caption text-muted-foreground">
                      {participant.email}
                    </div>
                  )}
                </div>
                <ParticipantSignOutButton />
              </div>
              {history.length >= form.maxVersions ? (
                <Alert>
                  <LockIcon aria-hidden />
                  <AlertTitle>Upload limit reached</AlertTitle>
                  <AlertDescription>
                    You&apos;ve uploaded the maximum of{" "}
                    {form.maxVersions === 1
                      ? "1 version"
                      : `${form.maxVersions} versions`}{" "}
                    for this form.
                  </AlertDescription>
                </Alert>
              ) : (
                <UploadForm
                  slug={form.slug}
                  maxFileMb={form.maxFileMb}
                  maxVersions={form.maxVersions}
                  submittedCount={history.length}
                  participant={{
                    team: participant.teamName,
                    email: participant.email,
                  }}
                />
              )}
            </>
          )}
        {state === "closed" && (
          <Alert>
            <LockIcon aria-hidden />
            <AlertTitle>Submissions are closed</AlertTitle>
            <AlertDescription>They closed on {closes}.</AlertDescription>
          </Alert>
        )}
        {participant && (
          <SubmissionHistory
            slug={form.slug}
            history={history}
            maxVersions={form.maxVersions}
            timezone={timezone}
          />
        )}
      </CardContent>
    </Card>
  )
}

function SubmissionHistory({
  slug,
  history,
  maxVersions,
  timezone,
}: {
  slug: string
  history: { id: string; createdAt: Date; fileSize: number }[]
  maxVersions: number
  timezone: string
}) {
  return (
    <div className="flex flex-col gap-3 border-t pt-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Submission history</h2>
        <span className="type-caption text-muted-foreground">
          {history.length} of {maxVersions}{" "}
          {maxVersions === 1 ? "version" : "versions"}
        </span>
      </div>
      {history.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Your uploaded versions will appear here.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {history.map((item, index) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-2 text-sm"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <FileTextIcon
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">
                      {formatDateTime(item.createdAt, timezone)}
                    </span>
                    {index === 0 && <Badge variant="token">Latest</Badge>}
                  </div>
                  <div className="type-caption text-muted-foreground">
                    {formatFileSize(item.fileSize)}
                  </div>
                </div>
              </div>
              {isStorageReady && (
                <Button asChild variant="ghost" size="sm">
                  <a
                    href={`/api/writeups/${slug}/file/${item.id}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLinkIcon data-icon="inline-start" />
                    Open PDF
                  </a>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
