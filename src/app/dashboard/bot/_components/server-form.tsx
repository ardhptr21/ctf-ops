"use client"

import * as React from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { Server } from "@/lib/bot/server"

import { saveServerAction } from "../actions"

type ServerFormProps = {
  /** Null when no server is chosen, or the bot was removed from it. */
  serverId: string | null
  servers: Server[]
}

export function ServerForm({ serverId, servers }: ServerFormProps) {
  const [value, setValue] = React.useState(serverId ?? "")
  const [isPending, startTransition] = React.useTransition()

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    startTransition(async () => {
      const { error } = await saveServerAction(value)
      if (error) toast.error(error)
      else toast.success("Server saved")
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Field>
        <FieldLabel htmlFor="server">Server</FieldLabel>
        <Select value={value} onValueChange={setValue}>
          <SelectTrigger id="server" className="w-full">
            <SelectValue placeholder="Choose a server" />
          </SelectTrigger>
          <SelectContent position="popper">
            {servers.map(({ id, name }) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Button
        type="submit"
        className="self-start"
        disabled={isPending || !value || value === serverId}
      >
        {isPending ? "Saving…" : "Save server"}
      </Button>
    </form>
  )
}
