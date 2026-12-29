import { Suspense } from "react"
import type { Metadata } from "next"

import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import { listTimeZones } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"

import { TimezoneForm } from "./_components/timezone-form"

export const metadata: Metadata = {
  title: "General settings",
}

export default function GeneralSettingsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Configuration"
        title="General settings"
        description="Settings that apply to the whole dashboard."
      />
      <div className="max-w-2xl">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
          <TimezoneCard />
        </Suspense>
      </div>
    </>
  )
}

async function TimezoneCard() {
  const user = await requireUser()
  if (!hasFeature(user, "settings")) return <ForbiddenPage />
  const { timezone } = await getSettings()

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Timezone</h2>
        </CardTitle>
        <CardDescription>
          Dates and times are entered and shown in this timezone. If you change
          it, scheduled messages keep their date and time, but in the new
          timezone. Writeup forms still open and close at the same moment.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <TimezoneForm timezone={timezone} options={listTimeZones(timezone)} />
      </CardContent>
    </Card>
  )
}
