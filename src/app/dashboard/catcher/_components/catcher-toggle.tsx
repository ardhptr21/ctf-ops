"use client"

import * as React from "react"
import { PauseIcon, PlayIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

import { toggleCatcherAction } from "../actions"

type CatcherToggleProps = {
  id: string
  enabled: boolean
}

export function CatcherToggle({ id, enabled }: CatcherToggleProps) {
  const [isPending, startTransition] = React.useTransition()

  function handleToggle() {
    startTransition(async () => {
      const result = await toggleCatcherAction(id, !enabled)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success(enabled ? "Trap paused" : "Trap resumed")
      }
    })
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={isPending}
      onClick={handleToggle}
    >
      {enabled ? (
        <PauseIcon data-icon="inline-start" />
      ) : (
        <PlayIcon data-icon="inline-start" />
      )}
      {isPending ? "Saving…" : enabled ? "Pause" : "Resume"}
    </Button>
  )
}
