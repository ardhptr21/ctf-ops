import { cn } from "@/lib/utils"

type HighlightProps = {
  children: React.ReactNode
  mono?: boolean
  className?: string
}

/** Inline green emphasis for dynamic values inside prose and dialog copy. */
export function Highlight({
  children,
  mono = false,
  className,
}: HighlightProps) {
  return (
    <span
      className={cn(
        "font-medium text-lime",
        mono && "font-mono text-xs",
        className
      )}
    >
      {children}
    </span>
  )
}
