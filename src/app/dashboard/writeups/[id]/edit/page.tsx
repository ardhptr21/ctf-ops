import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { z } from "zod"

import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { getExternalAuthSettings } from "@/lib/external-auth/settings"
import { toDateAndTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import { getForm, getPublicLink } from "@/lib/writeups"

import { WriteupFormEditor } from "../../_components/writeup-form-editor"

export const metadata: Metadata = {
  title: "Edit writeup form",
}

type EditWriteupFormPageProps = PageProps<"/dashboard/writeups/[id]/edit">

export default function EditWriteupFormPage({
  params,
}: EditWriteupFormPageProps) {
  return (
    <>
      <PageHeader eyebrow="Writeups" title="Edit form" />
      <Suspense
        fallback={<Skeleton className="h-96 w-full max-w-2xl rounded-xl" />}
      >
        <EditWriteupForm params={params} />
      </Suspense>
    </>
  )
}

async function EditWriteupForm({
  params,
}: Pick<EditWriteupFormPageProps, "params">) {
  const user = await requireUser()
  if (!hasFeature(user, "writeups")) return <ForbiddenPage />
  const id = z.uuid().safeParse((await params).id)
  const form = id.success ? await getForm(id.data) : null
  if (!form) notFound()

  const [{ timezone }, externalAuth] = await Promise.all([
    getSettings(),
    getExternalAuthSettings(),
  ])
  const opens = toDateAndTime(form.opensAt, timezone)
  const closes = toDateAndTime(form.closesAt, timezone)

  return (
    <WriteupFormEditor
      id={form.id}
      linkPrefix={getPublicLink("")}
      timezone={timezone}
      isExternalAuthEnabled={externalAuth.enabled}
      defaultValues={{
        title: form.title,
        slug: form.slug,
        description: form.description,
        opensDate: opens.date,
        opensTime: opens.time,
        closesDate: closes.date,
        closesTime: closes.time,
        maxFileMb: form.maxFileMb,
        maxVersions: form.maxVersions,
        requireAuth: form.requireAuth,
      }}
    />
  )
}
