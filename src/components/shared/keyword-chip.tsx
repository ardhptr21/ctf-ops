import { cn } from "@/lib/utils"

/**
 * DESIGN.md › chip-lime-keyword — wraps a single keyword inside a heading as a
 * syntax highlight. Inherits the surrounding type. Keep to one per viewport.
 */
export function KeywordChip({
  className,
  ...props
}: React.ComponentProps<"mark">) {
  return (
    <mark
      data-slot="keyword-chip"
      className={cn(
        "rounded-xs bg-lime px-[0.2em] text-ink box-decoration-clone",
        className
      )}
      {...props}
    />
  )
}
