import type { Metadata } from "next"
import Link from "next/link"

import { StatusPage } from "@/components/shared/status-page"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Page not found",
}

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col">
      <StatusPage
        code="404"
        title="Page not found"
        description="The link may be wrong, or the page may have been removed."
        action={
          <Button asChild>
            <Link href="/dashboard">Go to dashboard</Link>
          </Button>
        }
      />
    </main>
  )
}
