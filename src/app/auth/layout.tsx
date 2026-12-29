import { Logo } from "@/components/brand/logo"

export default function ExternalAuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-12">
      <Logo />
      {children}
    </main>
  )
}
