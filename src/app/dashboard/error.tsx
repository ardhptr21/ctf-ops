"use client"

import { ErrorPage, type ErrorPageProps } from "@/components/shared/error-page"

/** Keeps the dashboard shell in place when a page inside it fails. */
export default function DashboardError(props: ErrorPageProps) {
  return <ErrorPage {...props} />
}
