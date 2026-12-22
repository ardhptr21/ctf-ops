import { cn } from "@/lib/utils"

type SectionProps = React.ComponentProps<"section"> & {
  id: string
  title: string
  description?: string
}

export function Section({
  id,
  title,
  description,
  className,
  children,
  ...props
}: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("flex scroll-mt-32 flex-col gap-8", className)}
      {...props}
    >
      <div className="flex flex-col gap-1 border-b pb-4">
        <h2 id={`${id}-title`} className="type-heading-lg">
          {title}
        </h2>
        {description && (
          <p className="type-caption text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  )
}

type SpecimenProps = React.ComponentProps<"div"> & {
  label: string
}

/** A labelled group of examples. `className` styles the example row. */
export function Specimen({
  label,
  className,
  children,
  ...props
}: SpecimenProps) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="type-caption text-muted-foreground">{label}</h3>
      <div
        className={cn("flex flex-wrap items-center gap-3", className)}
        {...props}
      >
        {children}
      </div>
    </div>
  )
}
