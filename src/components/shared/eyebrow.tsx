import { cn } from "@/lib/utils"

export function Eyebrow({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="eyebrow"
      className={cn("type-eyebrow text-muted-foreground", className)}
      {...props}
    />
  )
}
