"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

/** Keeps server-rendered data on the page current while the tab is visible. */
export function AutoRefresh({ intervalMs }: { intervalMs: number }) {
  const router = useRouter()

  React.useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh()
    }, intervalMs)
    return () => clearInterval(interval)
  }, [router, intervalMs])

  return null
}
