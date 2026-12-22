import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

/**
 * DESIGN.md › Buttons
 * - default     → button-primary / button-inverted (polarity follows the canvas)
 * - secondary   → button-ghost-on-dark (translucent fill, rounded-xl)
 * - token       → button-violet-token (mid-violet pill)
 * - Pressed state swaps polarity (button-*-pressed).
 */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding type-button-cap whitespace-nowrap transition-[background-color,color,border-color,box-shadow,opacity] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/60 disabled:pointer-events-none aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:opacity-90 active:bg-primary-pressed active:text-primary-pressed-foreground active:opacity-100 disabled:bg-hairline-cloud disabled:text-on-dark-muted dark:shadow-level-1 dark:disabled:bg-on-dark-faint",
        secondary:
          "rounded-xl bg-secondary text-secondary-foreground hover:bg-accent active:bg-accent/80 disabled:opacity-50",
        outline:
          "border-input bg-transparent type-button-cap-light hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent disabled:opacity-50",
        ghost:
          "type-button-cap-light hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent disabled:opacity-50",
        token:
          "rounded-xl border-violet-deep/40 bg-violet-mid type-button-cap-light text-white hover:opacity-90 active:opacity-80 disabled:opacity-50",
        destructive:
          "bg-destructive text-white dark:text-ink hover:opacity-90 active:opacity-80 focus-visible:ring-destructive/40 disabled:opacity-50",
        link: "h-auto! px-0! normal-case tracking-normal font-medium underline underline-offset-4 disabled:opacity-50",
      },
      size: {
        default:
          "h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-7 gap-1 rounded-sm px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-3 text-[13px] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 gap-2 px-5",
        icon: "size-10",
        "icon-xs": "size-7 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
