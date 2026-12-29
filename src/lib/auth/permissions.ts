export const USER_ROLES = ["admin", "member"] as const
export type UserRole = (typeof USER_ROLES)[number]

export const FEATURES = [
  "messages",
  "writeups",
  "catcher",
  "bot",
  "integrations",
  "settings",
] as const
export type Feature = (typeof FEATURES)[number]

const FEATURE_SET = new Set<string>(FEATURES)

export const FEATURE_META: Record<
  Feature,
  { label: string; shortLabel: string; description: string }
> = {
  messages: {
    label: "Scheduled messages",
    shortLabel: "Scheduled",
    description: "Create, edit, and delete scheduled Discord messages.",
  },
  writeups: {
    label: "Writeups",
    shortLabel: "Writeups",
    description: "Manage writeup forms and review submitted PDFs.",
  },
  catcher: {
    label: "Catcher",
    shortLabel: "Catcher",
    description: "Create canary traps and inspect captured requests.",
  },
  bot: {
    label: "Bot",
    shortLabel: "Bot",
    description: "Control bot status, token, and connected Discord server.",
  },
  integrations: {
    label: "Integrations",
    shortLabel: "Integrations",
    description: "Configure external services such as rCTF External Auth.",
  },
  settings: {
    label: "General settings",
    shortLabel: "General",
    description: "Change the dashboard timezone.",
  },
}

export const FORBIDDEN_MESSAGE = "You don't have access to this feature."

type AccessUser = {
  role: UserRole
  features: readonly Feature[]
}

export function isAdmin(user: AccessUser) {
  return user.role === "admin"
}

export function hasFeature(user: AccessUser, feature: Feature) {
  return user.role === "admin" || user.features.includes(feature)
}

export function normalizeRole(value: unknown): UserRole {
  return value === "admin" ? "admin" : "member"
}

export function normalizeFeatures(value: unknown): Feature[] {
  if (!Array.isArray(value)) return []
  const allowed = new Set<Feature>()
  for (const entry of value) {
    if (typeof entry === "string" && FEATURE_SET.has(entry)) {
      allowed.add(entry as Feature)
    }
  }
  return FEATURES.filter((feature) => allowed.has(feature))
}
