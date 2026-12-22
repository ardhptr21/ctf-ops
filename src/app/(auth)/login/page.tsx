import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthCard, AuthFormSkeleton } from "@/components/auth/auth-card"
import { LoginForm } from "@/components/auth/login-form"
import { getCurrentUser } from "@/lib/auth/session"
import { needsSetup } from "@/lib/auth/setup"

export const metadata: Metadata = {
  title: "Sign in",
}

export default function LoginPage() {
  return (
    <AuthCard title="Sign in" description="Use your CTF OPS account.">
      <Suspense fallback={<AuthFormSkeleton fields={2} />}>
        <LoginGate />
      </Suspense>
    </AuthCard>
  )
}

async function LoginGate() {
  if (await getCurrentUser()) redirect("/dashboard")
  if (await needsSetup()) redirect("/setup")
  return <LoginForm />
}
