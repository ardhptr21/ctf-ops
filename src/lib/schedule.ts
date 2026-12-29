import { Temporal } from "temporal-polyfill"

import type { MessageValues } from "@/lib/validations/message"

/** A wall-clock schedule. It only becomes a moment in time with a timezone. */
export type Schedule = Pick<
  MessageValues,
  "date" | "time" | "repeat" | "weekdays"
>

export const ON_TIME_MS = 60_000

export function getNextRun(
  schedule: Schedule,
  timeZone: string,
  after: Date
): Date | null {
  if (!schedule.date || !schedule.time) return null
  if (schedule.repeat === "weekly" && schedule.weekdays.length === 0) return null
  const start = Temporal.PlainDate.from(schedule.date)
  const plainTime = Temporal.PlainTime.from(schedule.time)
  const today = Temporal.Instant.fromEpochMilliseconds(after.getTime())
    .toZonedDateTimeISO(timeZone)
    .toPlainDate()

  for (const date of getCandidates(schedule, start, today)) {
    // Times skipped by a clock change move forward to the next valid time.
    const run = date.toZonedDateTime({ timeZone, plainTime }).epochMilliseconds
    if (run > after.getTime()) return new Date(run)
  }
  return null
}

function getCandidates(
  { repeat, weekdays }: Schedule,
  start: Temporal.PlainDate,
  today: Temporal.PlainDate
) {
  const from = Temporal.PlainDate.compare(start, today) > 0 ? start : today
  const nextDays = Array.from({ length: 8 }, (_, days) => from.add({ days }))

  switch (repeat) {
    case "none":
      return [start]
    case "daily":
      return nextDays
    case "weekly":
      return nextDays.filter((date) => weekdays.includes(date.dayOfWeek))
    case "monthly": {
      const { months } = start
        .toPlainYearMonth()
        .until(from.toPlainYearMonth(), { largestUnit: "months" })
      // Adding to the start keeps the 31st, and shorter months use their last day.
      return [0, 1].map((extra) => start.add({ months: months + extra }))
    }
  }
}

export function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value })
    return true
  } catch {
    return false
  }
}

const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>()
const offsetFormatters = new Map<string, Intl.DateTimeFormat>()

function getDateTimeFormatter(timeZone: string) {
  let formatter = dateTimeFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
    dateTimeFormatters.set(timeZone, formatter)
  }
  return formatter
}

export function formatDateTime(date: Date, timeZone: string) {
  return getDateTimeFormatter(timeZone).format(date)
}

/** The moment a wall-clock date and time stand for in a timezone. */
export function toDate(date: string, time: string, timeZone: string) {
  const { epochMilliseconds } = Temporal.PlainDate.from(date).toZonedDateTime({
    timeZone,
    plainTime: Temporal.PlainTime.from(time),
  })
  return new Date(epochMilliseconds)
}

/** The reverse of `toDate`, as form field values. */
export function toDateAndTime(value: Date, timeZone: string) {
  const local = Temporal.Instant.fromEpochMilliseconds(
    value.getTime()
  ).toZonedDateTimeISO(timeZone)
  return {
    date: local.toPlainDate().toString(),
    time: local.toPlainTime().toString({ smallestUnit: "minute" }),
  }
}

export function getToday(timeZone: string) {
  return Temporal.Now.plainDateISO(timeZone).toString()
}

export type TimeZoneOption = { value: string; offset: string }

export function listTimeZones(current: string): TimeZoneOption[] {
  const names = new Set([current, ...Intl.supportedValuesOf("timeZone")])
  names.delete("UTC")
  const now = new Date()
  return ["UTC", ...[...names].sort()].map((value) => ({ value, offset: getOffset(value, now) }))
}

function getOffset(timeZone: string, date: Date) {
  let formatter = offsetFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en", {
      timeZone,
      timeZoneName: "shortOffset",
    })
    offsetFormatters.set(timeZone, formatter)
  }
  const parts = formatter.formatToParts(date)
  return parts.find(({ type }) => type === "timeZoneName")?.value ?? ""
}
