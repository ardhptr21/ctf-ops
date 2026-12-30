"use client"

import * as React from "react"
import { toast } from "sonner"

import { ChannelOptions } from "@/components/shared/channel-options"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Select, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { ChannelGroup } from "@/lib/bot/server"

import { saveTestChannelAction } from "../actions"

const NONE_VALUE = "__none__"

type TestChannelFormProps = {
  channelId: string | null
  groups: ChannelGroup[]
}

export function TestChannelForm({ channelId, groups }: TestChannelFormProps) {
  const initial = channelId ?? NONE_VALUE
  const [value, setValue] = React.useState(initial)
  const [isPending, startTransition] = React.useTransition()

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    startTransition(async () => {
      const next = value === NONE_VALUE ? null : value
      const { error } = await saveTestChannelAction(next)
      if (error) toast.error(error)
      else toast.success(next ? "Test channel saved" : "Test channel cleared")
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Field>
        <FieldLabel htmlFor="test-channel">Channel</FieldLabel>
        <Select value={value} onValueChange={setValue}>
          <SelectTrigger id="test-channel" className="w-full">
            <SelectValue placeholder="Choose a test channel" />
          </SelectTrigger>
          <ChannelOptions
            groups={groups}
            emptyOption={{ value: NONE_VALUE, label: "None (disabled)" }}
          />
        </Select>
      </Field>
      <Button
        type="submit"
        className="self-start"
        disabled={isPending || value === initial}
      >
        {isPending ? "Saving…" : "Save test channel"}
      </Button>
    </form>
  )
}
