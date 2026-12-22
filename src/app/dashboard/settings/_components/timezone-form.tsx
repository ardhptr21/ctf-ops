"use client"

import * as React from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { TimeZoneOption } from "@/lib/schedule"

import { saveTimezoneAction } from "../actions"

const subscribe = () => () => {}

type TimezoneFormProps = {
  timezone: string
  options: TimeZoneOption[]
}

export function TimezoneForm({ timezone, options }: TimezoneFormProps) {
  const [value, setValue] = React.useState(timezone)
  const [isPending, startTransition] = React.useTransition()
  // Only the browser knows this, so it is empty while rendering on the server.
  const deviceTimezone = React.useSyncExternalStore(
    subscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null
  )
  const canUseDevice =
    deviceTimezone !== null &&
    deviceTimezone !== value &&
    options.some((option) => option.value === deviceTimezone)

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    startTransition(async () => {
      const { error } = await saveTimezoneAction(value)
      if (error) toast.error(error)
      else toast.success(`Timezone set to ${value}`)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Field>
        <FieldLabel htmlFor="timezone">Timezone</FieldLabel>
        <Select value={value} onValueChange={setValue}>
          <SelectTrigger id="timezone" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {options.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                textValue={option.value}
              >
                <span>{option.value}</span>
                <span className="text-muted-foreground">{option.offset}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldDescription>
          With the list open, type a name such as Europe/Paris to jump to it.
        </FieldDescription>
      </Field>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isPending || value === timezone}>
          {isPending ? "Saving…" : "Save timezone"}
        </Button>
        {canUseDevice && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setValue(deviceTimezone)}
          >
            Use {deviceTimezone}
          </Button>
        )}
      </div>
    </form>
  )
}
