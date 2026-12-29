"use client"

import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { ShieldCheckIcon } from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { TextField } from "@/components/shared/text-field"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  FEATURE_META,
  FEATURES,
  USER_ROLES,
  type Feature,
  type UserRole,
} from "@/lib/auth/permissions"
import { PASSWORD_MIN_LENGTH } from "@/lib/validations/auth"
import {
  createUserSchema,
  updateUserSchema,
  type CreateUserValues,
  type UpdateUserValues,
} from "@/lib/validations/users"

import { createUserAction, updateUserAction } from "../actions"

const ROLE_LABELS: Record<UserRole, string> = {
  member: "Member",
  admin: "Admin",
}

type CreateFormProps = {
  mode: "create"
}

type EditFormProps = {
  mode: "edit"
  userId: string
  isSelf: boolean
  defaultValues: UpdateUserValues
}

type UserFormProps = CreateFormProps | EditFormProps

export function UserForm(props: UserFormProps) {
  if (props.mode === "create") return <CreateUserForm />
  return (
    <EditUserForm
      userId={props.userId}
      isSelf={props.isSelf}
      defaultValues={props.defaultValues}
    />
  )
}

function CreateUserForm() {
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "member",
      features: [],
    },
  })
  const role = useWatch({ control, name: "role" })

  return (
    <form
      method="post"
      noValidate
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={handleSubmit(async (values) => {
        const result = await createUserAction(values)
        if (!result) return
        if (result.field) setError(result.field, { message: result.error })
        else toast.error(result.error)
      })}
    >
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Account</h2>
          </CardTitle>
          <CardDescription>
            The user can sign in with this email and password right away.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <TextField
              label="Name"
              autoComplete="off"
              error={errors.name}
              {...register("name")}
            />
            <TextField
              label="Email"
              type="email"
              autoComplete="off"
              error={errors.email}
              {...register("email")}
            />
            <TextField
              label="Initial password"
              type="password"
              autoComplete="new-password"
              description={`At least ${PASSWORD_MIN_LENGTH} characters. They can change it after signing in.`}
              error={errors.password}
              {...register("password")}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Access</h2>
          </CardTitle>
          <CardDescription>
            Choose whether this user is an admin or which features they can use.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <RoleSelect
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.role}
                />
              )}
            />
            {role === "admin" ? (
              <AdminAccessNote />
            ) : (
              <Controller
                control={control}
                name="features"
                render={({ field }) => (
                  <FeatureSwitches
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            )}
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating…" : "Create user"}
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard/users">Cancel</Link>
        </Button>
      </div>
    </form>
  )
}

function EditUserForm({
  userId,
  isSelf,
  defaultValues,
}: Omit<EditFormProps, "mode">) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateUserValues>({
    resolver: zodResolver(updateUserSchema),
    defaultValues,
  })
  const role = useWatch({ control, name: "role" })

  return (
    <form
      method="post"
      noValidate
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={handleSubmit(async (values) => {
        const result = await updateUserAction(userId, values)
        if (!result) return
        if (result.field) setError(result.field, { message: result.error })
        else toast.error(result.error)
      })}
    >
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Account</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <TextField
              label="Name"
              autoComplete="off"
              error={errors.name}
              {...register("name")}
            />
            <TextField
              label="Email"
              type="email"
              autoComplete="off"
              error={errors.email}
              {...register("email")}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Access</h2>
          </CardTitle>
          <CardDescription>
            Changes take effect on the user&apos;s next request.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <RoleSelect
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={isSelf}
                  description={
                    isSelf ? "You can't change your own role." : undefined
                  }
                  error={errors.role}
                />
              )}
            />
            {role === "admin" ? (
              <AdminAccessNote />
            ) : (
              <Controller
                control={control}
                name="features"
                render={({ field }) => (
                  <FeatureSwitches
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            )}
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Save changes"}
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard/users">Cancel</Link>
        </Button>
      </div>
    </form>
  )
}

function RoleSelect({
  value,
  onChange,
  onBlur,
  disabled,
  description,
  error,
}: {
  value: UserRole
  onChange: (value: UserRole) => void
  onBlur: () => void
  disabled?: boolean
  description?: string
  error?: { message?: string }
}) {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="user-role">Role</FieldLabel>
      <Select
        value={value}
        disabled={disabled}
        onValueChange={(next) => onChange(next as UserRole)}
      >
        <SelectTrigger
          id="user-role"
          onBlur={onBlur}
          aria-invalid={!!error}
          className="w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {USER_ROLES.map((role) => (
            <SelectItem key={role} value={role}>
              {ROLE_LABELS[role]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? (
        <FieldError errors={[error]} />
      ) : (
        description && <FieldDescription>{description}</FieldDescription>
      )}
    </Field>
  )
}

function AdminAccessNote() {
  return (
    <Alert>
      <ShieldCheckIcon aria-hidden />
      <AlertTitle>Full access</AlertTitle>
      <AlertDescription>
        Admins can use every feature, including managing users.
      </AlertDescription>
    </Alert>
  )
}

function FeatureSwitches({
  value,
  onChange,
}: {
  value: Feature[]
  onChange: (next: Feature[]) => void
}) {
  function toggle(feature: Feature, checked: boolean) {
    const next = checked
      ? [...value, feature]
      : value.filter((item) => item !== feature)
    onChange(FEATURES.filter((item) => next.includes(item)))
  }

  return (
    <div className="flex flex-col gap-4 border-t pt-5">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">Allowed features</span>
        <span className="type-caption text-muted-foreground">
          Overview is always available.
        </span>
      </div>
      <div className="flex flex-col gap-4">
        {FEATURES.map((feature) => {
          const id = `feature-${feature}`
          const meta = FEATURE_META[feature]
          const checked = value.includes(feature)
          return (
            <Field key={feature} orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor={id}>{meta.label}</FieldLabel>
                <FieldDescription>{meta.description}</FieldDescription>
              </FieldContent>
              <Switch
                id={id}
                checked={checked}
                onCheckedChange={(next) => toggle(feature, next)}
              />
            </Field>
          )
        })}
      </div>
    </div>
  )
}
