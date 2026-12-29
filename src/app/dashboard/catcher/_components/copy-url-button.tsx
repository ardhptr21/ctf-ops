"use client"

import { CopyIcon, LinkIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

type CopyUrlButtonProps = {
  url: string
  compact?: boolean
  label?: string
}

export function CopyUrlButton({
  url,
  compact = false,
  label = "Copy URL",
}: CopyUrlButtonProps) {
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url)
      toast.success("Catcher URL copied")
    } catch {
      toast.error("Couldn't copy the URL.")
    }
  }

  if (compact) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        onClick={handleCopy}
      >
        <CopyIcon />
      </Button>
    )
  }

  return (
    <Button type="button" onClick={handleCopy}>
      <LinkIcon data-icon="inline-start" />
      {label}
    </Button>
  )
}
