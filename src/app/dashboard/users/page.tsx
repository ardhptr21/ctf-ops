import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { PencilIcon, PlusIcon, UsersIcon } from "lucide-react"

import { DeleteButton } from "@/components/shared/delete-button"
import { EmptyState } from "@/components/shared/empty-state"
import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { Highlight } from "@/components/shared/highlight"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { FEATURE_META, isAdmin } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { listUsers } from "@/lib/users"

import { ResetPasswordDialog } from "./_components/reset-password-dialog"
import { deleteUserAction } from "./actions"

export const metadata: Metadata = {
  title: "Users",
}

export default function UsersPage() {
  return (
    <>
      <PageHeader
        eyebrow="Configuration"
        title="Users"
        description="Manage dashboard accounts and which features each user can access."
        actions={
          <Button asChild>
            <Link href="/dashboard/users/new">
              <PlusIcon data-icon="inline-start" />
              New user
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <UsersList />
      </Suspense>
    </>
  )
}

async function UsersList() {
  const actor = await requireUser()
  if (!isAdmin(actor)) return <ForbiddenPage />

  const users = await listUsers()

  if (users.length === 0) {
    return (
      <EmptyState
        icon={UsersIcon}
        title="No users"
        description="Create an account to give teammates access to the dashboard."
      />
    )
  }

  return (
    <Card size="sm" className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-5">User</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Access</TableHead>
            <TableHead className="pr-5">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map(({ id, name, email, role, features }) => {
            const isSelf = id === actor.id
            return (
              <TableRow key={id}>
                <TableCell className="max-w-72 py-3 pl-5">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{name}</span>
                    {isSelf && <Badge variant="outline">You</Badge>}
                  </div>
                  <div className="truncate text-muted-foreground">{email}</div>
                </TableCell>
                <TableCell>
                  <Badge variant={role === "admin" ? "token" : "secondary"}>
                    {role === "admin" ? "Admin" : "Member"}
                  </Badge>
                </TableCell>
                <TableCell className="max-w-96 whitespace-normal">
                  {role === "admin" ? (
                    <span className="text-muted-foreground">All features</span>
                  ) : features.length === 0 ? (
                    <span className="text-muted-foreground">No features</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {features.map((feature) => (
                        <Badge key={feature} variant="outline">
                          {FEATURE_META[feature].shortLabel}
                        </Badge>
                      ))}
                    </div>
                  )}
                </TableCell>
                <TableCell className="pr-5">
                  <div className="flex justify-end gap-1">
                    {!isSelf && (
                      <ResetPasswordDialog
                        userId={id}
                        userName={name}
                        compact
                      />
                    )}
                    <Button asChild variant="ghost" size="icon-sm">
                      <Link
                        href={`/dashboard/users/${id}/edit`}
                        aria-label={`Edit "${name}"`}
                      >
                        <PencilIcon />
                      </Link>
                    </Button>
                    {!isSelf && (
                      <DeleteButton
                        label={`Delete "${name}"`}
                        title="Delete this user?"
                        description={
                          <>
                            <Highlight>{name}</Highlight> (
                            <Highlight mono>{email}</Highlight>) will be signed
                            out and lose access to the dashboard.
                          </>
                        }
                        successMessage="User deleted"
                        action={deleteUserAction.bind(null, id)}
                      />
                    )}
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}
