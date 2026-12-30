"use client"

import * as React from "react"
import { AtSignIcon, HashIcon, UserIcon } from "lucide-react"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import type { ChannelGroup, Role } from "@/lib/bot/server"
import type { MemberMention } from "@/lib/mentions"
import { cn } from "@/lib/utils"

type Suggestion =
  | { kind: "channel"; id: string; label: string; meta: string; insert: string }
  | { kind: "special"; id: string; label: string; meta: string; insert: string }
  | { kind: "role"; id: string; label: string; meta: string; insert: string }
  | {
      kind: "member"
      id: string
      label: string
      meta: string
      insert: string
      member: MemberMention
    }

type ActiveTrigger = {
  trigger: "#" | "@"
  query: string
  start: number
  end: number
}

const TRIGGER_RE = /(?:^|[\s([{"'*_~>])([#@])([^\s#@]*)$/
const MAX_SUGGESTIONS = 8
const MIN_MEMBER_QUERY = 2
const SEARCH_DEBOUNCE_MS = 250

function detectTrigger(value: string, cursor: number): ActiveTrigger | null {
  const before = value.slice(0, cursor)
  const match = TRIGGER_RE.exec(before)
  if (!match) return null
  const trigger = match[1] as "#" | "@"
  const query = match[2] ?? ""
  const start = cursor - query.length - 1
  return { trigger, query, start, end: cursor }
}

type MentionTextareaProps = {
  id?: string
  name: string
  label: string
  description?: string
  placeholder?: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  inputRef?: (node: HTMLTextAreaElement | null) => void
  error?: { message?: string }
  channelGroups: ChannelGroup[]
  roles: Role[]
  onMemberSelect?: (member: MemberMention) => void
}

export function MentionTextarea({
  id: providedId,
  name,
  label,
  description,
  placeholder,
  value,
  onChange,
  onBlur,
  inputRef,
  error,
  channelGroups,
  roles,
  onMemberSelect,
}: MentionTextareaProps) {
  const generatedId = React.useId()
  const id = providedId ?? generatedId
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)
  const [active, setActive] = React.useState<ActiveTrigger | null>(null)
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [searchState, setSearchState] = React.useState<{
    query: string
    members: MemberMention[]
    restricted: boolean
  }>({ query: "", members: [], restricted: false })

  const assignRef = React.useCallback(
    (node: HTMLTextAreaElement | null) => {
      textareaRef.current = node
      inputRef?.(node)
    },
    [inputRef]
  )

  const memberQuery =
    active?.trigger === "@" && active.query.length >= MIN_MEMBER_QUERY
      ? active.query.trim()
      : ""

  React.useEffect(() => {
    if (!memberQuery) return

    const controller = new AbortController()
    const timeout = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/messages/members?q=${encodeURIComponent(memberQuery)}`,
          { signal: controller.signal }
        )
        if (!res.ok) return
        const data = (await res.json()) as {
          members?: MemberMention[]
          restricted?: boolean
        }
        setSearchState({
          query: memberQuery,
          members: Array.isArray(data.members) ? data.members : [],
          restricted: Boolean(data.restricted),
        })
      } catch {
        // Aborted on next keystroke or offline.
      }
    }, SEARCH_DEBOUNCE_MS)

    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [memberQuery])

  const isSearchingMembers =
    memberQuery.length >= MIN_MEMBER_QUERY && searchState.query !== memberQuery
  const isMembersRestricted =
    memberQuery.length >= MIN_MEMBER_QUERY &&
    searchState.query === memberQuery &&
    searchState.restricted

  const suggestions = React.useMemo<Suggestion[]>(() => {
    if (!active) return []
    const q = active.query.toLowerCase()

    if (active.trigger === "#") {
      const list: Suggestion[] = []
      for (const { category, channels } of channelGroups) {
        for (const ch of channels) {
          if (!q || ch.name.toLowerCase().includes(q)) {
            list.push({
              kind: "channel",
              id: `ch:${ch.id}`,
              label: `#${ch.name}`,
              meta: category?.name ?? "Channel",
              insert: `#${ch.name}`,
            })
          }
        }
      }
      return list.slice(0, MAX_SUGGESTIONS)
    }

    const list: Suggestion[] = []
    for (const special of [
      { id: "everyone", label: "@everyone", meta: "Notify everyone" },
      { id: "here", label: "@here", meta: "Notify online members" },
    ]) {
      if (!q || special.id.includes(q)) {
        list.push({
          kind: "special",
          id: `sp:${special.id}`,
          label: special.label,
          meta: special.meta,
          insert: special.label,
        })
      }
    }

    for (const role of roles) {
      if (!q || role.name.toLowerCase().includes(q)) {
        list.push({
          kind: "role",
          id: `role:${role.id}`,
          label: `@${role.name}`,
          meta: "Role",
          insert: `@${role.name}`,
        })
      }
    }

    const remoteMembers =
      memberQuery.length >= MIN_MEMBER_QUERY && searchState.query === memberQuery
        ? searchState.members
        : []
    for (const member of remoteMembers) {
      list.push({
        kind: "member",
        id: `user:${member.id}`,
        label: `@${member.username}`,
        meta:
          member.displayName !== member.username
            ? member.displayName
            : "Member",
        insert: `@${member.username}`,
        member,
      })
    }

    return list.slice(0, MAX_SUGGESTIONS)
  }, [active, channelGroups, roles, memberQuery, searchState])

  const safeIndex =
    suggestions.length > 0 ? Math.min(selectedIndex, suggestions.length - 1) : 0

  function updateTrigger(nextValue: string, cursor: number | null) {
    if (cursor === null) {
      setActive(null)
      return
    }
    const found = detectTrigger(nextValue, cursor)
    setActive(found)
    setSelectedIndex(0)
  }

  function applySuggestion(item: Suggestion) {
    if (!active) return
    if (item.kind === "member") onMemberSelect?.(item.member)
    const nextCursor = active.start + item.insert.length + 1
    const nextValue = `${value.slice(0, active.start)}${item.insert} ${value.slice(active.end)}`
    onChange(nextValue)
    setActive(null)
    requestAnimationFrame(() => {
      const el = textareaRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(nextCursor, nextCursor)
    })
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!active || suggestions.length === 0) return

    if (event.key === "ArrowDown") {
      event.preventDefault()
      setSelectedIndex((prev) => (prev + 1) % suggestions.length)
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setSelectedIndex(
        (prev) => (prev - 1 + suggestions.length) % suggestions.length
      )
    } else if (event.key === "Enter" || event.key === "Tab") {
      const chosen = suggestions[safeIndex]
      if (chosen) {
        event.preventDefault()
        applySuggestion(chosen)
      }
    } else if (event.key === "Escape") {
      event.preventDefault()
      setActive(null)
    }
  }

  let footerNote: string | null = null
  if (active?.trigger === "@") {
    if (isMembersRestricted) {
      footerNote =
        "Enable Server Members Intent in Discord Developer Portal to search and mention users."
    } else if (isSearchingMembers) {
      footerNote = "Searching server users…"
    } else if (active.query.length < MIN_MEMBER_QUERY) {
      footerNote = `Type at least ${MIN_MEMBER_QUERY} characters to search server users.`
    }
  }

  const showMenu =
    active !== null && (suggestions.length > 0 || footerNote !== null)

  return (
    <Field data-invalid={!!error} className="relative">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <Textarea
          id={id}
          name={name}
          ref={assignRef}
          value={value}
          placeholder={placeholder}
          aria-invalid={!!error}
          onChange={(event) => {
            const nextValue = event.target.value
            onChange(nextValue)
            updateTrigger(nextValue, event.target.selectionStart)
          }}
          onClick={(event) =>
            updateTrigger(
              event.currentTarget.value,
              event.currentTarget.selectionStart
            )
          }
          onKeyUp={(event) => {
            if (
              event.key === "ArrowDown" ||
              event.key === "ArrowUp" ||
              event.key === "Enter" ||
              event.key === "Tab" ||
              event.key === "Escape"
            ) {
              return
            }
            updateTrigger(
              event.currentTarget.value,
              event.currentTarget.selectionStart
            )
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            setActive(null)
            onBlur?.()
          }}
        />

        {showMenu && (
          <div
            role="listbox"
            aria-label={
              active.trigger === "#"
                ? "Channel suggestions"
                : "Mention suggestions"
            }
            className="absolute right-0 left-0 z-30 mt-1 overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md"
          >
            {suggestions.length > 0 && (
              <ul className="max-h-56 overflow-y-auto p-1">
                {suggestions.map((item, index) => {
                  const isSelected = index === safeIndex
                  const Icon =
                    item.kind === "channel"
                      ? HashIcon
                      : item.kind === "member"
                        ? UserIcon
                        : AtSignIcon
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseDown={(event) => {
                          event.preventDefault()
                          applySuggestion(item)
                        }}
                        onMouseEnter={() => setSelectedIndex(index)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-sm px-2.5 py-1.5 text-left text-sm transition-colors",
                          isSelected
                            ? "bg-accent text-accent-foreground"
                            : "hover:bg-accent/60"
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2 font-medium">
                          <Icon
                            className="size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {item.meta}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            {footerNote && (
              <div
                className={cn(
                  "bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground",
                  suggestions.length > 0 && "border-t"
                )}
              >
                {footerNote}
              </div>
            )}
          </div>
        )}
      </div>
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={[error]} />
    </Field>
  )
}
