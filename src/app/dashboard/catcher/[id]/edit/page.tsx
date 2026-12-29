import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { z } from "zod"

import { PageHeader } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { requireUser } from "@/lib/auth/session"
import { getCatcher, getCatcherUrlPrefix } from "@/lib/catcher"

import { CatcherForm } from "../../_components/catcher-form"

export const metadata: Metadata = {
  title: "Edit catcher trap",
}

type EditCatcherPageProps = PageProps<"/dashboard/catcher/[id]/edit">

export default function EditCatcherPage({ params }: EditCatcherPageProps) {
  return (
    <>
      <PageHeader eyebrow="Catcher" title="Edit trap" />
      <Suspense
        fallback={<Skeleton className="h-96 w-full max-w-2xl rounded-xl" />}
      >
        <EditCatcher params={params} />
      </Suspense>
    </>
  )
}

async function EditCatcher({
  params,
}: Pick<EditCatcherPageProps, "params">) {
  await requireUser()
  const id = z.uuid().safeParse((await params).id)
  const catcher = id.success ? await getCatcher(id.data) : null
  if (!catcher) notFound()

  return (
    <CatcherForm
      id={catcher.id}
      urlPrefix={getCatcherUrlPrefix()}
      defaultValues={{
        name: catcher.name,
        notes: catcher.notes,
        token: catcher.token,
        enabled: catcher.enabled,
        responseStatus: catcher.responseStatus,
        responseContentType: catcher.responseContentType,
        responseBody: catcher.responseBody,
      }}
    />
  )
}
