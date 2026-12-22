import { z } from "zod"

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."))

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
})

export const setupSchema = z
  .object({
    name: z.string().trim().min(1, "Enter your name.").max(100, "Use 100 characters or fewer."),
    email,
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
      .max(PASSWORD_MAX_LENGTH, `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match.",
  })

export type LoginValues = z.infer<typeof loginSchema>
export type SetupValues = z.infer<typeof setupSchema>
