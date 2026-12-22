import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { z } from "zod"

import { PageHeader } from "@/components/shared/page-header"
import { requireUser } from "@/lib/auth/session"
import { getMessage } from "@/lib/messages"

import {
  MessageEditor,
  MessageEditorSkeleton,
} from "../_components/message-editor"

export const metadata: Metadata = {
  title: "Edit scheduled message",
}

type EditMessagePageProps = PageProps<"/dashboard/messages/[id]">

export default function EditMessagePage({ params }: EditMessagePageProps) {
  return (
    <>
      <PageHeader eyebrow="Scheduled messages" title="Edit message" />
      <Suspense fallback={<MessageEditorSkeleton />}>
        <EditMessage params={params} />
      </Suspense>
    </>
  )
}

async function EditMessage({ params }: Pick<EditMessagePageProps, "params">) {
  await requireUser()
  const id = z.uuid().safeParse((await params).id)
  const message = id.success ? await getMessage(id.data) : null
  if (!message) notFound()

  return <MessageEditor message={message} />
}
