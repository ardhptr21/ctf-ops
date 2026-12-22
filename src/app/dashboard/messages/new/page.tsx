import { Suspense } from "react"
import type { Metadata } from "next"

import { PageHeader } from "@/components/shared/page-header"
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
  await requireUser()
  return <MessageEditor />
}
