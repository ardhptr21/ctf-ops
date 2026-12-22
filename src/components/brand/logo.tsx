import { cn } from "@/lib/utils"

type LogoProps = React.ComponentProps<"span"> & {
  /** Hide the wordmark and only render the mark (e.g. collapsed sidebar). */
  markOnly?: boolean
}

export function LogoMark({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
      {...props}
    >
      <rect width="32" height="32" rx="8" className="fill-night" />
      <path
        d="M10 9v14M10 9h9l-2.5 4 2.5 4h-9"
        className="stroke-lime"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.5" cy="22" r="1.75" className="fill-pink" />
    </svg>
  )
}

export function Logo({ className, markOnly = false, ...props }: LogoProps) {
  return (
    <span
      className={cn("inline-flex items-center gap-2.5", className)}
      {...props}
    >
      <LogoMark />
      {!markOnly && (
        <span className="font-display text-lg leading-none font-bold tracking-tight uppercase">
          CTF <span className="text-muted-foreground">Ops</span>
        </span>
      )}
    </span>
  )
}
