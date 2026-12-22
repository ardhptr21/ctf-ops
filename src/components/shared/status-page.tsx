import { cn } from "@/lib/utils"

type StatusPageProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Short label above the title, e.g. "404". */
  code?: React.ReactNode
  title: React.ReactNode
  description: React.ReactNode
  action?: React.ReactNode
}

/** Centered message that takes over the page, e.g. not found or an error. */
export function StatusPage({
  code,
  title,
  description,
  action,
  className,
  ...props
}: StatusPageProps) {
  return (
    <div
      data-slot="status-page"
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center",
        className
      )}
      {...props}
    >
      <div className="flex max-w-md flex-col gap-2">
        {code && (
          <p className="font-display text-6xl leading-none font-bold text-muted-foreground">
            {code}
          </p>
        )}
        <h1 className="type-heading-xl text-balance">{title}</h1>
        <p className="type-caption text-pretty text-muted-foreground">
          {description}
        </p>
      </div>
      {action}
    </div>
  )
}
