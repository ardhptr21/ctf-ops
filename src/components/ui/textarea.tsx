import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-20 w-full rounded-sm border border-input bg-background px-3 py-2 text-base font-medium transition-[box-shadow,border-color] outline-none placeholder:font-normal placeholder:text-muted-foreground focus-visible:border-ring focus-visible:shadow-input-focus focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-night",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
