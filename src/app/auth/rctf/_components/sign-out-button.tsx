"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { LogOutIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

export function ParticipantSignOutButton() {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  function handleSignOut() {
    startTransition(async () => {
      try {
        const res = await fetch("/api/external-auth/logout", {
          method: "POST",
        })
        if (!res.ok) throw new Error()
        toast.success("Signed out")
        router.refresh()
      } catch {
        toast.error("Couldn't sign out. Try again.")
      }
    })
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={isPending}
      onClick={handleSignOut}
    >
      <LogOutIcon data-icon="inline-start" />
      {isPending ? "Signing out…" : "Sign out"}
    </Button>
  )
}
