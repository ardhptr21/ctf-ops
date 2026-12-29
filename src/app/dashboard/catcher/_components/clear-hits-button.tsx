"use client"

import * as React from "react"
import { Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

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
  const [open, setOpen] = React.useState(false)
  const [isPending, startTransition] = React.useTransition()

  function handleClear() {
    startTransition(async () => {
      await clearCatcherHitsAction(catcherId)
      setOpen(false)
      toast.success("Hits cleared")
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" disabled={hitCount === 0}>
          <Trash2Icon data-icon="inline-start" />
          Clear hits
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clear all hits?</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            All {hitCount === 1 ? "1 logged hit" : `${hitCount} logged hits`}{" "}
            for &ldquo;{catcherName}&rdquo; will be deleted. The trap URL stays
            active.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={isPending}
            onClick={handleClear}
          >
            {isPending ? "Clearing…" : "Clear hits"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
