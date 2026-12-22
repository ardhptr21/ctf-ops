"use client"

import * as React from "react"
import { ExternalLinkIcon } from "lucide-react"

import { DeleteButton } from "@/components/shared/delete-button"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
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
  return (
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
          {teams.map(({ key, latest, earlier }) => (
            <TeamRows key={key} latest={latest} earlier={earlier} />
          ))}
        </TableBody>
      </Table>
    </Card>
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
            description={`The PDF that ${team} submitted on ${submittedAt} will be deleted. This can't be undone.`}
            successMessage="Writeup deleted"
            action={deleteSubmissionAction.bind(null, id)}
          />
        </div>
      </TableCell>
    </TableRow>
  )
}
