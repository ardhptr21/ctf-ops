"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { signIn } from "@/components/auth/sign-in"
import { TextField } from "@/components/shared/text-field"
import { Button } from "@/components/ui/button"
import { FieldError, FieldGroup } from "@/components/ui/field"
import { loginSchema } from "@/lib/validations/auth"

export function LoginForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  })
  const isPending = isSubmitting || isSubmitSuccessful

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(async (values) => {
        const message = await signIn(values)
        if (message) setError("root", { message })
      })}
    >
      <FieldGroup>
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
          autoComplete="current-password"
          error={errors.password}
          {...register("password")}
        />
        <FieldError errors={[errors.root]} />
        <Button type="submit" disabled={isPending}>
          {isPending ? "Signing in…" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  )
}
