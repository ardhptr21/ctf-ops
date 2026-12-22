import type { Metadata } from "next"
import { FlagIcon, PlusIcon } from "lucide-react"

import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { requireUser } from "@/lib/auth/session"

export const metadata: Metadata = {
  title: "Overview",
}

export default async function DashboardPage() {
  await requireUser()

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Overview"
        description="Configure the CTF OPS Discord bot and manage your CTF events from one place."
      />
      <EmptyState
        icon={FlagIcon}
        title="No events yet"
        description="Create your first CTF event to start tracking challenges, teams and solves."
        action={
          <Button disabled>
            <PlusIcon data-icon="inline-start" />
            New event
          </Button>
        }
      />
    </>
  )
}
