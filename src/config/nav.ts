import {
  BotIcon,
  CalendarClockIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  PlugIcon,
  RadarIcon,
  SettingsIcon,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  title: string
  href: string
  icon: LucideIcon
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
      },
      { title: "Writeups", href: "/dashboard/writeups", icon: FileTextIcon },
      { title: "Catcher", href: "/dashboard/catcher", icon: RadarIcon },
    ],
  },
  {
    label: "Configuration",
    items: [
      { title: "Bot", href: "/dashboard/bot", icon: BotIcon },
      {
        title: "Integrations",
        href: "/dashboard/integrations",
        icon: PlugIcon,
      },
      {
        title: "General",
        href: "/dashboard/settings",
        icon: SettingsIcon,
      },
    ],
  },
]
