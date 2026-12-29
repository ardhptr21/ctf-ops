"use client"

import { Trash2Icon } from "lucide-react"

import { ConfirmButton } from "@/components/shared/confirm-button"
import { Highlight } from "@/components/shared/highlight"
import { Button } from "@/components/ui/button"

import { clearCatcherHitsAction } from "../actions"

type ClearHitsButtonProps = {
  catcherId: string
  catcherName: string
  hitCount: number
}

export function ClearHitsButton({
  catcherId,
  catcherName,
  hitCount,
}: ClearHitsButtonProps) {
  const count = hitCount === 1 ? "1 logged hit" : `${hitCount} logged hits`

  return (
    <ConfirmButton
      trigger={
        <Button type="button" variant="outline" disabled={hitCount === 0}>
          <Trash2Icon data-icon="inline-start" />
          Clear hits
        </Button>
      }
      title="Clear all hits?"
      description={
        <>
          All <Highlight>{count}</Highlight> for{" "}
          <Highlight>{catcherName}</Highlight> will be deleted. The trap URL
          stays active.
        </>
      }
      confirmLabel="Clear hits"
      pendingLabel="Clearing…"
      successMessage="Hits cleared"
      action={() => clearCatcherHitsAction(catcherId)}
    />
  )
}
