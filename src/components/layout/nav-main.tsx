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

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function NavMain({ groups = dashboardNav }: { groups?: NavGroup[] }) {
  return (
    // Routes with an ID in the URL only know their path once they are requested.
    <Suspense fallback={<NavLinks groups={groups} pathname="" />}>
      <CurrentNavLinks groups={groups} />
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
