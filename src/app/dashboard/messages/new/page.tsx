import { Suspense } from "react"
import type { Metadata } from "next"

import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"

import {
  MessageEditor,
  MessageEditorSkeleton,
} from "../_components/message-editor"

export const metadata: Metadata = {
  title: "New scheduled message",
}

export default function NewMessagePage() {
  return (
    <>
      <PageHeader eyebrow="Scheduled messages" title="New message" />
      <Suspense fallback={<MessageEditorSkeleton />}>
        <NewMessage />
      </Suspense>
    </>
  )
}

async function NewMessage() {
  const user = await requireUser()
  if (!hasFeature(user, "messages")) return <ForbiddenPage />
  return <MessageEditor />
}
