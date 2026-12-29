"use client"

import * as React from "react"
import { ExternalLinkIcon, SearchIcon, XIcon } from "lucide-react"

import { DeleteButton } from "@/components/shared/delete-button"
import { Highlight } from "@/components/shared/highlight"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { deleteSubmissionAction } from "../actions"

export type Submission = {
  id: string
  team: string
  email: string
  submittedAt: string
  size: string
}

export type TeamSubmissions = {
  key: string
  latest: Submission
  earlier: Submission[]
}

type SubmissionTableProps = {
  teams: TeamSubmissions[]
  timezone: string
}

export function SubmissionTable({ teams, timezone }: SubmissionTableProps) {
  const [query, setQuery] = React.useState("")
  const normalized = query.trim().toLowerCase()

  const filtered = React.useMemo(() => {
    if (!normalized) return teams
    return teams.filter(({ latest, earlier }) =>
      [latest, ...earlier].some(
        (item) =>
          item.team.toLowerCase().includes(normalized) ||
          item.email.toLowerCase().includes(normalized)
      )
    )
  }, [teams, normalized])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by team or email…"
            aria-label="Search submissions"
            className="pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Clear search"
              className="absolute top-1/2 right-1.5 -translate-y-1/2"
              onClick={() => setQuery("")}
            >
              <XIcon />
            </Button>
          )}
        </div>
        {normalized && (
          <span className="text-sm text-muted-foreground">
            {filtered.length} of {teams.length}{" "}
            {teams.length === 1 ? "team" : "teams"}
          </span>
        )}
      </div>

      <Card size="sm" className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Team</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Submitted ({timezone})</TableHead>
              <TableHead>Size</TableHead>
              <TableHead className="pr-5">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-10 text-center text-muted-foreground"
                >
                  No teams match &ldquo;{query.trim()}&rdquo;.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map(({ key, latest, earlier }) => (
                <TeamRows key={key} latest={latest} earlier={earlier} />
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

function TeamRows({ latest, earlier }: Omit<TeamSubmissions, "key">) {
  const [isExpanded, setIsExpanded] = React.useState(false)

  return (
    <>
      <SubmissionRow submission={latest}>
        {earlier.length > 0 && (
          <button
            type="button"
            aria-expanded={isExpanded}
            className="cursor-pointer text-muted-foreground underline underline-offset-4 hover:text-foreground"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? "Hide" : "Show"} {earlier.length} earlier
          </button>
        )}
      </SubmissionRow>
      {isExpanded &&
        earlier.map((submission) => (
          <SubmissionRow
            key={submission.id}
            submission={submission}
            isEarlier
          />
        ))}
    </>
  )
}

type SubmissionRowProps = {
  submission: Submission
  isEarlier?: boolean
  children?: React.ReactNode
}

function SubmissionRow({
  submission: { id, team, email, submittedAt, size },
  isEarlier = false,
  children,
}: SubmissionRowProps) {
  return (
    <TableRow
      data-earlier={isEarlier}
      className="group data-[earlier=true]:text-muted-foreground"
    >
      <TableCell className="max-w-72 py-3 pl-5 group-data-[earlier=true]:pl-10">
        <div className="truncate font-medium">{team}</div>
        {children}
      </TableCell>
      <TableCell className="max-w-72 truncate">{email}</TableCell>
      <TableCell>{submittedAt}</TableCell>
      <TableCell>{size}</TableCell>
      <TableCell className="pr-5">
        <div className="flex justify-end gap-1">
          <Button asChild variant="ghost" size="sm">
            <a
              href={`/dashboard/writeups/file/${id}`}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLinkIcon data-icon="inline-start" />
              Open PDF
            </a>
          </Button>
          <DeleteButton
            label={`Delete the writeup of ${team} from ${submittedAt}`}
            title="Delete this writeup?"
            description={
              <>
                The PDF that <Highlight>{team}</Highlight> submitted on{" "}
                <Highlight>{submittedAt}</Highlight> will be deleted. This
                can&apos;t be undone.
              </>
            }
            successMessage="Writeup deleted"
            action={deleteSubmissionAction.bind(null, id)}
          />
        </div>
      </TableCell>
    </TableRow>
  )
}
