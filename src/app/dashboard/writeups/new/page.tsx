import { Suspense } from "react"
import type { Metadata } from "next"

import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { getExternalAuthSettings } from "@/lib/external-auth/settings"
import { getToday } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
import { DEFAULT_MAX_VERSIONS } from "@/lib/validations/writeup"
import { getPublicLink } from "@/lib/writeups"

import { WriteupFormEditor } from "../_components/writeup-form-editor"

export const metadata: Metadata = {
  title: "New writeup form",
}

export default function NewWriteupFormPage() {
  return (
    <>
      <PageHeader eyebrow="Writeups" title="New form" />
      <Suspense
        fallback={<Skeleton className="h-96 w-full max-w-2xl rounded-xl" />}
      >
        <NewWriteupForm />
      </Suspense>
    </>
  )
}

async function NewWriteupForm() {
  const user = await requireUser()
  if (!hasFeature(user, "writeups")) return <ForbiddenPage />
  const [{ timezone }, externalAuth] = await Promise.all([
    getSettings(),
    getExternalAuthSettings(),
  ])

  return (
    <WriteupFormEditor
      linkPrefix={getPublicLink("")}
      timezone={timezone}
      isExternalAuthEnabled={externalAuth.enabled}
      defaultValues={{
        title: "",
        slug: "",
        description: "",
        opensDate: getToday(timezone),
        opensTime: "00:00",
        closesDate: "",
        closesTime: "23:59",
        maxFileMb: 25,
        maxVersions: DEFAULT_MAX_VERSIONS,
        requireAuth: false,
      }}
    />
  )
}
