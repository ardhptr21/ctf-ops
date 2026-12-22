import { ThemeToggle } from "@/components/layout/theme-toggle"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

type AppHeaderProps = React.ComponentProps<"header"> & {
  /** Slot for breadcrumbs or a page-level title. */
  children?: React.ReactNode
}

export function AppHeader({ children, className, ...props }: AppHeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur supports-backdrop-filter:bg-background/75",
        className
      )}
      {...props}
    >
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 h-4 self-center!" />
      <div className="flex min-w-0 flex-1 items-center">{children}</div>
      <ThemeToggle />
    </header>
  )
}
