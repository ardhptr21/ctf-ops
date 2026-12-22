import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CalendarClockIcon, LockIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import { getFormBySlug, getFormState } from "@/lib/writeups"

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
        {state === "open" && (
          <UploadForm slug={form.slug} maxFileMb={form.maxFileMb} />
        )}
        {state === "closed" && (
          <Alert>
            <LockIcon aria-hidden />
            <AlertTitle>Submissions are closed</AlertTitle>
            <AlertDescription>They closed on {closes}.</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
