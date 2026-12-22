import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { AuthCard, AuthFormSkeleton } from "@/components/auth/auth-card"
import { needsSetup } from "@/lib/auth/setup"

import { SetupForm } from "./setup-form"

export const metadata: Metadata = {
  title: "Set up CTF OPS",
}

export default function SetupPage() {
  return (
    <AuthCard
      title="Create the admin account"
      description="This page closes once the account exists."
    >
      <Suspense fallback={<AuthFormSkeleton fields={4} />}>
        <SetupGate />
      </Suspense>
    </AuthCard>
  )
}

async function SetupGate() {
  // Check the database on every request, not at build time.
  await connection()
  if (!(await needsSetup())) redirect("/login")
  return <SetupForm />
}
