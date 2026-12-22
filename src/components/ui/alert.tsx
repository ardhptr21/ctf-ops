import * as React from "react"
import { cn } from "cn"

/**
 * Highlighted note inside a page or card. Violet, because DESIGN.md keeps lime
 * for headline chips. For a message that appears after an action, add
 * `role="alert"` so screen readers announce it.
 */
function Alert({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert"
      className={cn(
        "grid w-full gap-x-3 gap-y-0.5 rounded-md border border-violet bg-violet/15 px-4 py-3 text-foreground has-[>svg]:grid-cols-[auto_1fr] *:[svg]:row-span-2 *:[svg]:mt-0.5 *:[svg]:size-4",
        className
      )}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("text-sm font-semibold", className)}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("type-caption", className)}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription }
