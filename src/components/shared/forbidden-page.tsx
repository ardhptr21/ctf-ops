import Link from "next/link"

import { StatusPage } from "@/components/shared/status-page"
import { Button } from "@/components/ui/button"

export function ForbiddenPage() {
  return (
    <StatusPage
      code="403"
      title="No access"
      description="Your account doesn't have permission to open this page. Ask an admin if you need access."
      action={
        <Button asChild>
          <Link href="/dashboard">Go to overview</Link>
        </Button>
      }
    />
  )
}
