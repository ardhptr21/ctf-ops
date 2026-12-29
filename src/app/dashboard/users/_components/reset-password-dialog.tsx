"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { KeyRoundIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { Highlight } from "@/components/shared/highlight"
import { TextField } from "@/components/shared/text-field"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { FieldError, FieldGroup } from "@/components/ui/field"
import { PASSWORD_MIN_LENGTH } from "@/lib/validations/auth"
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from "@/lib/validations/users"

import { resetUserPasswordAction } from "../actions"

type ResetPasswordDialogProps = {
  userId: string
  userName: string
  compact?: boolean
}

export function ResetPasswordDialog({
  userId,
  userName,
  compact = false,
}: ResetPasswordDialogProps) {
  const [open, setOpen] = React.useState(false)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  })

  function handleOpenChange(next: boolean) {
    if (!next) reset()
    setOpen(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {compact ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Reset password for "${userName}"`}
          >
            <KeyRoundIcon />
          </Button>
        ) : (
          <Button type="button" variant="outline">
            <KeyRoundIcon data-icon="inline-start" />
            Reset password
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset password</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            Set a new password for <Highlight>{userName}</Highlight>. Their
            existing sessions will be signed out.
          </DialogDescription>
        </DialogHeader>
        <form
          method="post"
          noValidate
          onSubmit={handleSubmit(async (values) => {
            const result = await resetUserPasswordAction(userId, values)
            if (!result.ok) {
              setError("root", { message: result.error })
              return
            }
            reset()
            setOpen(false)
            toast.success(`Password reset for ${userName}`)
          })}
        >
          <FieldGroup>
            <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              description={`At least ${PASSWORD_MIN_LENGTH} characters.`}
              error={errors.password}
              {...register("password")}
            />
            <TextField
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword}
              {...register("confirmPassword")}
            />
            <FieldError errors={[errors.root]} />
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Resetting…" : "Reset password"}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  )
}
