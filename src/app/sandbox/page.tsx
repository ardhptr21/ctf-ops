import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { Logo } from "@/components/brand/logo"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { KeywordChip } from "@/components/shared/keyword-chip"

import {
  Badges,
  Buttons,
  Cards,
  DataDisplay,
  Navigation,
} from "./_components/components"
import { Forms } from "./_components/forms"
import { Colors, ShapeAndDepth, Typography } from "./_components/foundations"
import { Overlays } from "./_components/overlays"

export const metadata: Metadata = {
  title: "Design system",
  description: "Preview of the CTF OPS design tokens and components.",
}

const SECTIONS = [
  { id: "colors", label: "Colors" },
  { id: "typography", label: "Typography" },
  { id: "shape", label: "Shape" },
  { id: "buttons", label: "Buttons" },
  { id: "badges", label: "Badges and alerts" },
  { id: "cards", label: "Cards" },
  { id: "forms", label: "Forms" },
  { id: "data", label: "Data" },
  { id: "navigation", label: "Navigation" },
  { id: "overlays", label: "Overlays" },
]

export default function SandboxPage() {
  // Internal tool: only available from the dev server.
  if (process.env.NODE_ENV === "production") notFound()

  return (
    <>
      <header className="sticky top-0 z-10 border-b bg-background">
        <div className="mx-auto flex h-14 max-w-288 items-center justify-between px-4 md:px-6">
          <Link
            href="/dashboard"
            aria-label="CTF OPS dashboard"
            className="inline-flex rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
          >
            <Logo />
          </Link>
          <ThemeToggle />
        </div>
        <nav
          aria-label="Design system sections"
          className="mx-auto flex max-w-288 gap-1 overflow-x-auto [scrollbar-width:none] px-2 pb-2 md:px-4"
        >
          {SECTIONS.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              className="type-caption shrink-0 rounded-md px-2 py-1.5 text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>
      <main className="mx-auto flex w-full max-w-288 flex-col gap-16 px-4 py-12 md:gap-24 md:px-6">
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-4xl leading-tight font-medium sm:type-display-large">
            Design <KeywordChip>system</KeywordChip>
          </h1>
          <p className="type-body-md max-w-xl text-muted-foreground">
            Every token and component available to the dashboard. Switch the
            theme in the top right to check both.
          </p>
        </div>
        <Colors />
        <Typography />
        <ShapeAndDepth />
        <Buttons />
        <Badges />
        <Cards />
        <Forms />
        <DataDisplay />
        <Navigation />
        <Overlays />
      </main>
    </>
  )
}
