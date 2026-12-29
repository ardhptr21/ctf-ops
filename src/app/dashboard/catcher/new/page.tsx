import { Suspense } from "react"
import type { Metadata } from "next"

import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { generateCatcherToken, getCatcherUrlPrefix } from "@/lib/catcher"

import { CatcherForm } from "../_components/catcher-form"

export const metadata: Metadata = {
  title: "New catcher trap",
}

export default function NewCatcherPage() {
  return (
    <>
      <PageHeader eyebrow="Catcher" title="New trap" />
      <Suspense
        fallback={<Skeleton className="h-96 w-full max-w-2xl rounded-xl" />}
      >
        <NewCatcher />
      </Suspense>
    </>
  )
}

async function NewCatcher() {
  const user = await requireUser()
  if (!hasFeature(user, "catcher")) return <ForbiddenPage />

  return (
    <CatcherForm
      urlPrefix={getCatcherUrlPrefix()}
      defaultValues={{
        name: "",
        notes: "",
        token: generateCatcherToken(),
        enabled: true,
        responseStatus: 200,
        responseContentType: "text/plain",
        responseBody: "",
      }}
    />
  )
}
