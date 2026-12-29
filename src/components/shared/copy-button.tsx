"use client"

import * as React from "react"
import { CopyIcon, LinkIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

type CopyButtonProps = {
  value: string
  label?: string
  compact?: boolean
  icon?: "link" | "copy"
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  successMessage?: string
  errorMessage?: string
}

export function CopyButton({
  value,
  label = "Copy",
  compact = false,
  icon = "copy",
  variant,
  size,
  successMessage = "Copied",
  errorMessage = "Couldn't copy.",
}: CopyButtonProps) {
  const Icon = icon === "link" ? LinkIcon : CopyIcon

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(successMessage)
    } catch {
      toast.error(errorMessage)
    }
  }

  if (compact) {
    return (
      <Button
        type="button"
        variant={variant ?? "ghost"}
        size={size ?? "icon-sm"}
        aria-label={label}
        onClick={handleCopy}
      >
        <Icon />
      </Button>
    )
  }

  return (
    <Button
      type="button"
      variant={variant ?? "default"}
      size={size ?? "default"}
      onClick={handleCopy}
    >
      <Icon data-icon="inline-start" />
      {label}
    </Button>
  )
}
