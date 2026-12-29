import { Suspense } from "react"
import type { Metadata } from "next"
import { KeyRoundIcon } from "lucide-react"

import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { PageHeader } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { hasFeature } from "@/lib/auth/permissions"
import { requireUser } from "@/lib/auth/session"
import {
  getExternalAuthSettings,
  getRctfCallbackUrl,
} from "@/lib/external-auth/settings"

import { ExternalAuthCard } from "./_components/external-auth-form"

export const metadata: Metadata = {
  title: "Integrations",
}

export default function IntegrationsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Configuration"
        title="Integrations"
        description="Connect external services."
      />
      <Suspense
        fallback={<Skeleton className="h-96 w-full max-w-2xl rounded-xl" />}
      >
        <Integrations />
      </Suspense>
    </>
  )
}

async function Integrations() {
  const user = await requireUser()
  if (!hasFeature(user, "integrations")) return <ForbiddenPage />
  const settings = await getExternalAuthSettings()

  return (
    <Tabs defaultValue="external-auth" className="max-w-2xl gap-6">
      <TabsList aria-label="Integration categories" className="h-10!">
        <TabsTrigger value="external-auth" className="px-4">
          <KeyRoundIcon aria-hidden />
          External Auth
        </TabsTrigger>
      </TabsList>
      <TabsContent value="external-auth">
        <ExternalAuthCard
          settings={settings}
          callbackUrl={getRctfCallbackUrl()}
        />
      </TabsContent>
    </Tabs>
  )
}
