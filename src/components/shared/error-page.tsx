"use client"

import * as React from "react"

import { StatusPage } from "@/components/shared/status-page"
import { Button } from "@/components/ui/button"

export type ErrorPageProps = {
  error: unknown
  retry: () => void
}

function getDigest(error: unknown) {
  if (error instanceof Error && "digest" in error) {
    return typeof error.digest === "string" ? error.digest : undefined
  }
}

/** Shared UI for the error.tsx boundaries. Never shows the raw message. */
export function ErrorPage({ error, retry }: ErrorPageProps) {
  const digest = getDigest(error)

  React.useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <StatusPage
      title="This page couldn't load"
      description={
        digest ? (
          <>
            Try again. If it keeps happening, look for error{" "}
            <code>{digest}</code> in the server logs.
          </>
        ) : (
          "Try again. If it keeps happening, reload the page."
        )
      }
      action={<Button onClick={() => retry()}>Try again</Button>}
    />
  )
}
