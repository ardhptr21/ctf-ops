"use client"

import * as React from "react"
import { CheckIcon, CopyIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type CodeBlockProps = React.ComponentProps<"div"> & {
  code: string
  /** Optional label shown in the top bar, e.g. a filename or "bash". */
  label?: string
  copyable?: boolean
}

/**
 * DESIGN.md › code-block — night surface, Monaco, 16px at every breakpoint,
 * horizontal scroll instead of wrapping.
 */
export function CodeBlock({
  code,
  label,
  copyable = true,
  className,
  ...props
}: CodeBlockProps) {
  const [copied, setCopied] = React.useState(false)

  React.useEffect(() => {
    if (!copied) return
    const timeout = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timeout)
  }, [copied])

  async function handleCopy() {
    await navigator.clipboard.writeText(code)
    setCopied(true)
  }

  return (
    <div
      data-slot="code-block"
      className={cn(
        "group/code relative overflow-hidden rounded-md border border-hairline-violet bg-night text-white",
        className
      )}
      {...props}
    >
      {label && (
        <div className="flex h-9 items-center border-b border-hairline-violet px-4 type-micro-cap text-on-dark-muted">
          {label}
        </div>
      )}
      <pre className="overflow-x-auto p-4 pr-14 text-base leading-normal">
        <code>{code}</code>
      </pre>
      {copyable && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={handleCopy}
          aria-label={copied ? "Copied" : "Copy to clipboard"}
          className={cn(
            "absolute right-2 text-on-dark-muted hover:bg-hairline-violet hover:text-white",
            label ? "top-11" : "top-2"
          )}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </Button>
      )}
    </div>
  )
}
