import {
  BotIcon,
  CalendarClockIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  PlugIcon,
  RadarIcon,
  SettingsIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"

import type { Feature } from "@/lib/auth/permissions"

type NavItem = {
  title: string
  href: string
  icon: LucideIcon
  feature?: Feature
  adminOnly?: boolean
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

export const dashboardNav: NavGroup[] = [
  {
    label: "Operations",
    items: [
      { title: "Overview", href: "/dashboard", icon: LayoutDashboardIcon },
      {
        title: "Scheduled",
        href: "/dashboard/messages",
        icon: CalendarClockIcon,
        feature: "messages",
      },
      {
        title: "Writeups",
        href: "/dashboard/writeups",
        icon: FileTextIcon,
        feature: "writeups",
      },
      {
        title: "Catcher",
        href: "/dashboard/catcher",
        icon: RadarIcon,
        feature: "catcher",
      },
    ],
  },
  {
    label: "Configuration",
    items: [
      { title: "Bot", href: "/dashboard/bot", icon: BotIcon, feature: "bot" },
      {
        title: "Integrations",
        href: "/dashboard/integrations",
        icon: PlugIcon,
        feature: "integrations",
      },
      {
        title: "General",
        href: "/dashboard/settings",
        icon: SettingsIcon,
        feature: "settings",
      },
      {
        title: "Users",
        href: "/dashboard/users",
        icon: UsersIcon,
        adminOnly: true,
      },
    ],
  },
]
