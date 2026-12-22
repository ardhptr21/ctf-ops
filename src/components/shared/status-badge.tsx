import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

const STATUS = {
  live: { label: "Live", variant: "lime", dot: "bg-ink" },
  upcoming: { label: "Upcoming", variant: "violet", dot: "bg-white" },
  ended: { label: "Ended", variant: "secondary", dot: "bg-muted-foreground" },
  draft: { label: "Draft", variant: "outline", dot: "bg-muted-foreground" },
  online: { label: "Online", variant: "token", dot: "bg-lime" },
  connecting: { label: "Connecting", variant: "outline", dot: "bg-violet-mid" },
  offline: { label: "Offline", variant: "secondary", dot: "bg-muted-foreground" },
  error: { label: "Error", variant: "destructive", dot: "bg-destructive" },
} as const satisfies Record<
  string,
  {
    label: string
    variant: React.ComponentProps<typeof Badge>["variant"]
    dot: string
  }
>

export type Status = keyof typeof STATUS

type StatusBadgeProps = Omit<React.ComponentProps<typeof Badge>, "variant"> & {
  status: Status
}

/** Status pill for CTF events (live/upcoming/ended/draft) and bot health. */
export function StatusBadge({
  status,
  children,
  className,
  ...props
}: StatusBadgeProps) {
  const config = STATUS[status]

  return (
    <Badge
      variant={config.variant}
      data-status={status}
      className={cn("type-micro-cap", className)}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          config.dot,
          status === "live" && "animate-pulse"
        )}
      />
      {children ?? config.label}
    </Badge>
  )
}
