import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { isAdmin } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { getUser } from "@/lib/users"

import { ResetPasswordDialog } from "../../_components/reset-password-dialog"
import { UserForm } from "../../_components/user-form"

export const metadata: Metadata = {
  title: "Edit user",
}

type EditUserPageProps = PageProps<"/dashboard/users/[id]/edit">

export default function EditUserPage({ params }: EditUserPageProps) {
  return (
    <>
      <PageHeader eyebrow="Users" title="Edit user" />
      <Suspense
        fallback={<Skeleton className="h-96 w-full max-w-2xl rounded-xl" />}
      >
        <EditUser params={params} />
      </Suspense>
    </>
  )
}

async function EditUser({ params }: Pick<EditUserPageProps, "params">) {
  const actor = await requireUser()
  if (!isAdmin(actor)) return <ForbiddenPage />

  const user = await getUser((await params).id)
  if (!user) notFound()

  const isSelf = user.id === actor.id

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <UserForm
        mode="edit"
        userId={user.id}
        isSelf={isSelf}
        defaultValues={{
          name: user.name,
          email: user.email,
          role: user.role,
          features: user.features,
        }}
      />
      {!isSelf && (
        <div className="flex items-center justify-between gap-4 rounded-xl border bg-card px-6 py-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">Password</span>
            <span className="type-caption text-muted-foreground">
              Set a new password and sign out this user&apos;s active sessions.
            </span>
          </div>
          <ResetPasswordDialog userId={user.id} userName={user.name} />
        </div>
      )}
    </div>
  )
}
