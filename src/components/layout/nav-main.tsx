"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { dashboardNav, type NavGroup } from "@/config/nav"
import {
  hasFeature,
  isAdmin,
  type Feature,
  type UserRole,
} from "@/lib/auth/permissions"

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

type NavAccess = {
  role: UserRole
  features: Feature[]
}

function filterGroups(groups: NavGroup[], access?: NavAccess): NavGroup[] {
  if (!access) return groups
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.adminOnly) return isAdmin(access)
        if (item.feature) return hasFeature(access, item.feature)
        return true
      }),
    }))
    .filter((group) => group.items.length > 0)
}

export function NavMain({
  groups = dashboardNav,
  access,
}: {
  groups?: NavGroup[]
  access?: NavAccess
}) {
  const visibleGroups = filterGroups(groups, access)

  return (
    // Routes with an ID in the URL only know their path once they are requested.
    <Suspense fallback={<NavLinks groups={visibleGroups} pathname="" />}>
      <CurrentNavLinks groups={visibleGroups} />
    </Suspense>
  )
}

function CurrentNavLinks({ groups }: { groups: NavGroup[] }) {
  return <NavLinks groups={groups} pathname={usePathname()} />
}

type NavLinksProps = {
  groups: NavGroup[]
  pathname: string
}

function NavLinks({ groups, pathname }: NavLinksProps) {
  return groups.map((group) => (
    <SidebarGroup key={group.label}>
      <SidebarGroupLabel className="type-micro-cap">
        {group.label}
      </SidebarGroupLabel>
      <SidebarMenu>
        {group.items.map((item) => (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              asChild
              tooltip={item.title}
              isActive={isActive(pathname, item.href)}
            >
              <Link href={item.href}>
                <item.icon />
                <span>{item.title}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  ))
}
