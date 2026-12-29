import { Suspense } from "react"
import type { Metadata } from "next"

import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { isAdmin } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"

import { UserForm } from "../_components/user-form"

export const metadata: Metadata = {
  title: "New user",
}

export default function NewUserPage() {
  return (
    <>
      <PageHeader eyebrow="Users" title="New user" />
      <Suspense
        fallback={<Skeleton className="h-96 w-full max-w-2xl rounded-xl" />}
      >
        <NewUser />
      </Suspense>
    </>
  )
}

async function NewUser() {
  const actor = await requireUser()
  if (!isAdmin(actor)) return <ForbiddenPage />
  return <UserForm mode="create" />
}
