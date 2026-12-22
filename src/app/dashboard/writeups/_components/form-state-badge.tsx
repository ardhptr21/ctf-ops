import { StatusBadge } from "@/components/shared/status-badge"
import { getFormState, type WriteupForm } from "@/lib/writeups"

const STATES = {
  upcoming: { status: "upcoming", label: "Upcoming" },
  open: { status: "live", label: "Open" },
  closed: { status: "ended", label: "Closed" },
} as const

type FormStateBadgeProps = {
  form: Pick<WriteupForm, "opensAt" | "closesAt">
}

export function FormStateBadge({ form }: FormStateBadgeProps) {
  const { status, label } = STATES[getFormState(form)]
  return <StatusBadge status={status}>{label}</StatusBadge>
}
