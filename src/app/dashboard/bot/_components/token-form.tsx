"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { InfoIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { TextField } from "@/components/shared/text-field"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { botTokenSchema } from "@/lib/validations/bot"

import { saveBotTokenAction } from "../actions"

export function TokenForm({ hasToken }: { hasToken: boolean }) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(botTokenSchema),
    defaultValues: { token: "" },
  })

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(async (values) => {
        const { error } = await saveBotTokenAction(values)
        if (error) {
          setError("token", { message: error })
          return
        }
        // Don't keep the token in the page once it is stored.
        reset()
        toast.success("Bot token saved")
      })}
    >
      <FieldGroup>
        {hasToken && (
          <Alert>
            <InfoIcon aria-hidden />
            <AlertTitle>A token is saved</AlertTitle>
            <AlertDescription>
              Enter a new one only to replace it.
            </AlertDescription>
          </Alert>
        )}
        <TextField
          label={hasToken ? "New bot token" : "Bot token"}
          type="password"
          autoComplete="off"
          spellCheck={false}
          error={errors.token}
          {...register("token")}
        />
        <Button type="submit" className="self-start" disabled={isSubmitting}>
          {isSubmitting
            ? "Checking…"
            : hasToken
              ? "Replace token"
              : "Save token"}
        </Button>
      </FieldGroup>
    </form>
  )
}
