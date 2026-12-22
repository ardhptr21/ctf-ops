import { cn } from "@/lib/utils"

/** DESIGN.md › typography.eyebrow — uppercase label above headings. */
export function Eyebrow({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="eyebrow"
      className={cn("type-eyebrow text-muted-foreground", className)}
      {...props}
    />
  )
}
