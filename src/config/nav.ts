import { BotIcon, LayoutDashboardIcon, type LucideIcon } from "lucide-react"

export type NavItem = {
  title: string
  href: string
  icon: LucideIcon
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

/** Only list routes that exist. Add an item in the same change as its page. */
export const dashboardNav: NavGroup[] = [
  {
    label: "Operations",
    items: [
      { title: "Overview", href: "/dashboard", icon: LayoutDashboardIcon },
    ],
  },
  {
    label: "Configuration",
    items: [{ title: "Bot settings", href: "/dashboard/bot", icon: BotIcon }],
  },
]
