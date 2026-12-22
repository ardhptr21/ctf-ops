"use client"

import { LinkIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

export function CopyLinkButton({ url }: { url: string }) {
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url)
      toast.success("Link copied")
    } catch {
      toast.error("Couldn't copy the link.")
    }
  }

  return (
    <Button onClick={handleCopy}>
      <LinkIcon data-icon="inline-start" />
      Copy link
    </Button>
  )
}
