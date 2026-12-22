"use client"

import { ErrorPage, type ErrorPageProps } from "@/components/shared/error-page"

export default function RootError(props: ErrorPageProps) {
  return (
    <main className="flex flex-1 flex-col">
      <ErrorPage {...props} />
    </main>
  )
}
