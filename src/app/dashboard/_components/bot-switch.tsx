"use client"

import * as React from "react"
import { toast } from "sonner"

import { Switch } from "@/components/ui/switch"

import { setBotEnabledAction } from "../bot/actions"

type BotSwitchProps = {
  enabled: boolean
  disabled: boolean
}

export function BotSwitch({ enabled, disabled }: BotSwitchProps) {
  const [isPending, startTransition] = React.useTransition()
  const [checked, setChecked] = React.useOptimistic(enabled)

  function handleChange(next: boolean) {
    startTransition(async () => {
      setChecked(next)
      const { error } = await setBotEnabledAction(next)
      if (error) toast.error(error)
    })
  }

  return (
    <Switch
      aria-label="Run the bot"
      checked={checked}
      disabled={disabled || isPending}
      onCheckedChange={handleChange}
    />
  )
}
