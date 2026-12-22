import type { LucideIcon } from "lucide-react"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

type StatCardProps = React.ComponentProps<typeof Card> & {
  label: React.ReactNode
  value: React.ReactNode
  icon?: LucideIcon
  /** Supporting line under the value, e.g. "+3 since last week". */
  hint?: React.ReactNode
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  className,
  ...props
}: StatCardProps) {
  return (
    <Card size="sm" className={cn("gap-3 px-5", className)} {...props}>
      <div className="flex items-center justify-between gap-2">
        <span className="type-micro-cap text-muted-foreground group-data-[variant=featured]/card:text-on-dark-muted group-data-[variant=spotlight]/card:text-white/75">
          {label}
        </span>
        {Icon && (
          <Icon className="size-4 text-muted-foreground group-data-[variant=featured]/card:text-on-dark-muted group-data-[variant=spotlight]/card:text-white/75" />
        )}
      </div>
      <div className="font-display text-4xl leading-none font-bold tabular-nums">
        {value}
      </div>
      {hint && (
        <p className="type-caption text-muted-foreground group-data-[variant=featured]/card:text-on-dark-muted group-data-[variant=spotlight]/card:text-white/75">
          {hint}
        </p>
      )}
    </Card>
  )
}
