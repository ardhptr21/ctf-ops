import { Suspense } from "react"
import Link from "next/link"

import { Logo } from "@/components/brand/logo"
import { NavMain } from "@/components/layout/nav-main"
import { UserMenu } from "@/components/layout/user-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { requireUser } from "@/lib/auth/session"

export function AppSidebar(props: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="h-14 justify-center px-2">
        <Link
          href="/dashboard"
          aria-label="CTF OPS dashboard"
          className="inline-flex w-fit rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
        >
          <Logo className="group-data-[collapsible=icon]:[&>span:last-child]:hidden" />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <Suspense fallback={<NavSkeleton />}>
          <CurrentNav />
        </Suspense>
      </SidebarContent>
      <SidebarFooter>
        <Suspense fallback={<Skeleton className="h-12 w-full" />}>
          <CurrentUserMenu />
        </Suspense>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

async function CurrentNav() {
  const { role, features } = await requireUser()
  return <NavMain access={{ role, features }} />
}

async function CurrentUserMenu() {
  const { name, email } = await requireUser()
  return <UserMenu name={name} email={email} />
}

function NavSkeleton() {
  return (
    <div className="flex flex-col gap-2 p-2">
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-full" />
    </div>
  )
}
