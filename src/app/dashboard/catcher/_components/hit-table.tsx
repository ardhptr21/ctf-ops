"use client"

import * as React from "react"
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react"

import { CodeBlock } from "@/components/shared/code-block"
import { DeleteButton } from "@/components/shared/delete-button"
import { Highlight } from "@/components/shared/highlight"
import { Badge } from "@/components/ui/badge"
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

import { deleteCatcherHitAction } from "../actions"

type HitRowData = {
  id: string
  time: string
  method: string
  ip: string
  path: string
  query: string
  userAgent: string
  headers: Record<string, string>
  body: string
  bodyTruncated: boolean
}

type HitTableProps = {
  hits: HitRowData[]
  timezone: string
}

const METHOD_VARIANTS: Record<
  string,
  React.ComponentProps<typeof Badge>["variant"]
> = {
  GET: "violet",
  POST: "token",
  PUT: "secondary",
  PATCH: "secondary",
  DELETE: "destructive",
}

export function HitTable({ hits, timezone }: HitTableProps) {
  return (
    <Card size="sm" className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10 pl-4">
              <span className="sr-only">Inspect</span>
            </TableHead>
            <TableHead>Time ({timezone})</TableHead>
            <TableHead>Method</TableHead>
            <TableHead>IP</TableHead>
            <TableHead>Path &amp; query</TableHead>
            <TableHead>User-Agent</TableHead>
            <TableHead className="pr-5">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {hits.map((hit) => (
            <HitRow key={hit.id} hit={hit} />
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}

function HitRow({ hit }: { hit: HitRowData }) {
  const [isExpanded, setIsExpanded] = React.useState(false)
  const target = `${hit.path || "/"}${hit.query}`
  const headerEntries = Object.entries(hit.headers)
  const queryEntries = Array.from(new URLSearchParams(hit.query).entries())
  const variant = METHOD_VARIANTS[hit.method] ?? "outline"

  return (
    <>
      <TableRow>
        <TableCell className="pl-4">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "Hide request details" : "Inspect request"}
            onClick={() => setIsExpanded((prev) => !prev)}
          >
            {isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />}
          </Button>
        </TableCell>
        <TableCell className="whitespace-nowrap">{hit.time}</TableCell>
        <TableCell>
          <Badge variant={variant} className="font-mono">
            {hit.method}
          </Badge>
        </TableCell>
        <TableCell className="font-mono text-sm">{hit.ip}</TableCell>
        <TableCell className="max-w-64 truncate font-mono text-sm">
          {target}
        </TableCell>
        <TableCell className="max-w-72 truncate text-muted-foreground">
          {hit.userAgent || "–"}
        </TableCell>
        <TableCell className="pr-5">
          <div className="flex justify-end">
            <DeleteButton
              label={`Delete hit from ${hit.ip} at ${hit.time}`}
              title="Delete this hit?"
              description={
                <>
                  The request from <Highlight mono>{hit.ip}</Highlight> on{" "}
                  <Highlight>{hit.time}</Highlight> will be removed from the
                  log.
                </>
              }
              successMessage="Hit deleted"
              action={deleteCatcherHitAction.bind(null, hit.id)}
            />
          </div>
        </TableCell>
      </TableRow>

      {isExpanded && (
        <TableRow className="bg-muted/30 hover:bg-muted/30">
          <TableCell colSpan={7} className="p-5 whitespace-normal">
            <div className="flex flex-col gap-5 text-sm">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <span className="type-micro-cap text-muted-foreground">
                    Request target
                  </span>
                  <div className="rounded-md border bg-background px-3 py-2 font-mono text-sm break-all">
                    {hit.method} {target}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="type-micro-cap text-muted-foreground">
                    User-Agent
                  </span>
                  <div className="rounded-md border bg-background px-3 py-2 font-mono text-sm break-all">
                    {hit.userAgent || "–"}
                  </div>
                </div>
              </div>

              {queryEntries.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="type-micro-cap text-muted-foreground">
                    Query parameters
                  </span>
                  <div className="rounded-md border bg-background p-3 font-mono text-sm">
                    <dl className="grid gap-1.5 sm:grid-cols-[auto_1fr] sm:gap-x-4">
                      {queryEntries.map(([key, value], index) => (
                        <React.Fragment key={`${key}-${index}`}>
                          <dt className="font-semibold text-foreground">
                            {key}
                          </dt>
                          <dd className="break-all text-muted-foreground">
                            {value || '""'}
                          </dd>
                        </React.Fragment>
                      ))}
                    </dl>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <span className="type-micro-cap text-muted-foreground">
                  Headers ({headerEntries.length})
                </span>
                {headerEntries.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No headers recorded.
                  </p>
                ) : (
                  <div className="max-h-56 overflow-y-auto rounded-md border bg-background p-3 font-mono text-sm">
                    <dl className="grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-4">
                      {headerEntries.map(([key, value]) => (
                        <React.Fragment key={key}>
                          <dt className="font-semibold text-foreground">
                            {key}
                          </dt>
                          <dd className="break-all text-muted-foreground">
                            {value}
                          </dd>
                        </React.Fragment>
                      ))}
                    </dl>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <span className="type-micro-cap text-muted-foreground">
                    Body
                  </span>
                  {hit.bodyTruncated && (
                    <Badge variant="outline">Truncated at 8 KB</Badge>
                  )}
                </div>
                {hit.body ? (
                  <CodeBlock
                    code={hit.body}
                    className="[&_pre]:max-h-64 [&_pre]:overflow-auto [&_pre]:text-sm [&_pre]:whitespace-pre-wrap [&_pre]:break-all"
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">Empty body.</p>
                )}
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  )
}
