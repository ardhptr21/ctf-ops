"use client"

import { Trash2Icon } from "lucide-react"

import { ConfirmButton } from "@/components/shared/confirm-button"
import { Button } from "@/components/ui/button"

type DeleteButtonProps = {
  label: string
  title: string
  description: React.ReactNode
  successMessage: string
  action: () => Promise<{ error?: string } | void>
}

export function DeleteButton({
  label,
  title,
  description,
  successMessage,
  action,
}: DeleteButtonProps) {
  return (
    <ConfirmButton
      trigger={
        <Button variant="ghost" size="icon-sm" aria-label={label}>
          <Trash2Icon />
        </Button>
      }
      title={title}
      description={description}
      confirmLabel="Delete"
      pendingLabel="Deleting…"
      successMessage={successMessage}
      action={action}
    />
  )
}
