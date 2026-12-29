import { CenteredShell } from "@/components/layout/centered-shell"

export default function ExternalAuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <CenteredShell>{children}</CenteredShell>
}
