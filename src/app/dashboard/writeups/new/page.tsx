import { Suspense } from "react"
import type { Metadata } from "next"

import { PageHeader } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { requireUser } from "@/lib/auth/session"
import { getToday } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"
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
  await requireUser()
  const { timezone } = await getSettings()

  return (
    <WriteupFormEditor
      linkPrefix={getPublicLink("")}
      timezone={timezone}
      defaultValues={{
        title: "",
        slug: "",
        description: "",
        opensDate: getToday(timezone),
        opensTime: "00:00",
        closesDate: "",
        closesTime: "23:59",
        maxFileMb: 25,
      }}
    />
  )
}
