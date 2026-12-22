import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

/**
 * DESIGN.md › Pills, Badges, and Highlight Chips
 * - default  → pill-neutral-dark (night fill, rounded-xs)
 * - token    → violet-mid tag chip
 * - lime     → lime highlight; keep to one per viewport
 */
const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-xs border border-transparent px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring/60 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default:
          "bg-night text-white dark:border-hairline-violet [a]:hover:opacity-90",
        secondary: "bg-secondary text-secondary-foreground [a]:hover:bg-accent",
        token: "bg-violet-mid text-white [a]:hover:opacity-90",
        violet: "bg-violet-deep text-white [a]:hover:opacity-90",
        lime: "bg-lime text-ink [a]:hover:opacity-90",
        destructive:
          "bg-destructive/15 text-destructive [a]:hover:bg-destructive/25",
        outline:
          "border-border text-foreground [a]:hover:bg-accent [a]:hover:text-accent-foreground",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "underline underline-offset-4",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
