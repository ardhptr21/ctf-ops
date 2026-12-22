"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { signIn } from "@/components/auth/sign-in"
import { TextField } from "@/components/shared/text-field"
import { Button } from "@/components/ui/button"
import { FieldError, FieldGroup } from "@/components/ui/field"
import { PASSWORD_MIN_LENGTH, setupSchema } from "@/lib/validations/auth"

import { setupAction } from "./actions"

export function SetupForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm({
    resolver: zodResolver(setupSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  })
  const isPending = isSubmitting || isSubmitSuccessful

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(async (values) => {
        try {
          const { error } = await setupAction(values)
          const message = error ?? (await signIn(values))
          if (message) setError("root", { message })
        } catch {
          setError("root", {
            message: "Couldn't create the account. Try again.",
          })
        }
      })}
    >
      <FieldGroup>
        <TextField
          label="Name"
          autoComplete="name"
          error={errors.name}
          {...register("name")}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          error={errors.email}
          {...register("email")}
        />
        <TextField
          label="Password"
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
        <Button type="submit" disabled={isPending}>
          {isPending ? "Creating account…" : "Create account"}
        </Button>
      </FieldGroup>
    </form>
  )
}
