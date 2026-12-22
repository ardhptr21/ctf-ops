"use client"

import { ErrorPage, type ErrorPageProps } from "@/components/shared/error-page"
import { fontVariables } from "@/lib/fonts"

import "./globals.css"

/** Replaces the root layout when it fails, so it brings its own document. */
export default function GlobalError(props: ErrorPageProps) {
  return (
    <html lang="en" className={`${fontVariables} dark h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <title>Something went wrong · CTF OPS</title>
        <main className="flex flex-1 flex-col">
          <ErrorPage {...props} />
        </main>
      </body>
    </html>
  )
}
