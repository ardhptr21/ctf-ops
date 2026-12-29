"use client"

import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { InfoIcon } from "lucide-react"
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
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { toSlug } from "@/lib/slug"
import {
  MAX_FILE_MB,
  MAX_VERSIONS_LIMIT,
  writeupFormSchema,
  type WriteupFormValues,
} from "@/lib/validations/writeup"

import { saveFormAction } from "../actions"

type WriteupFormEditorProps = {
  id?: string
  defaultValues: WriteupFormValues
  linkPrefix: string
  timezone: string
  isExternalAuthEnabled: boolean
}

export function WriteupFormEditor({
  id,
  defaultValues,
  linkPrefix,
  timezone,
  isExternalAuthEnabled,
}: WriteupFormEditorProps) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({ resolver: zodResolver(writeupFormSchema), defaultValues })
  const requireAuth = useWatch({ control, name: "requireAuth" })
  const isLinkAutomatic = !id && !dirtyFields.slug

  return (
    <form
      method="post"
      noValidate
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={handleSubmit(async (values) => {
        const result = await saveFormAction(id ?? null, values)
        // Nothing comes back when it was saved, because that opens a new page.
        if (!result) return
        if (result.field) setError(result.field, { message: result.error })
        else toast.error(result.error)
      })}
    >
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Public page</h2>
          </CardTitle>
          <CardDescription>What teams see when they open it.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <TextField
              label="Title"
              error={errors.title}
              {...register("title", {
                onChange: (event) => {
                  if (isLinkAutomatic) {
                    setValue("slug", toSlug(event.target.value))
                  }
                },
              })}
            />
            <TextField
              label="Link"
              description={`Comes after ${linkPrefix}${id ? " (changing it breaks the old link)" : ""}`}
              error={errors.slug}
              {...register("slug")}
            />
            <TextField
              multiline
              label="Instructions (optional)"
              description="For example which challenges to include, or the language to write in."
              error={errors.description}
              {...register("description")}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Time and file</h2>
          </CardTitle>
          <CardDescription>
            Times are in {timezone}. Change this in{" "}
            <Link
              href="/dashboard/settings"
              className="underline underline-offset-4"
            >
              General settings
            </Link>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label="Opening date"
                type="date"
                error={errors.opensDate}
                {...register("opensDate")}
              />
              <TextField
                label="Opening time"
                type="time"
                error={errors.opensTime}
                {...register("opensTime")}
              />
              <TextField
                label="Closing date"
                type="date"
                error={errors.closesDate}
                {...register("closesDate")}
              />
              <TextField
                label="Closing time"
                type="time"
                error={errors.closesTime}
                {...register("closesTime")}
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label="Largest PDF (MB)"
                type="number"
                min={1}
                max={MAX_FILE_MB}
                error={errors.maxFileMb}
                {...register("maxFileMb", { valueAsNumber: true })}
              />
              <TextField
                label="Max versions per team"
                type="number"
                min={1}
                max={MAX_VERSIONS_LIMIT}
                error={errors.maxVersions}
                {...register("maxVersions", { valueAsNumber: true })}
              />
            </div>
            <Controller
              control={control}
              name="requireAuth"
              render={({ field }) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldLabel htmlFor="require-auth">
                      Require rCTF sign-in
                    </FieldLabel>
                    <FieldDescription>
                      Teams sign in with rCTF. Name and email come from their
                      account.
                    </FieldDescription>
                  </FieldContent>
                  <Switch
                    id="require-auth"
                    ref={field.ref}
                    checked={field.value}
                    onBlur={field.onBlur}
                    onCheckedChange={field.onChange}
                  />
                </Field>
              )}
            />
            {requireAuth && !isExternalAuthEnabled && (
              <Alert>
                <InfoIcon aria-hidden />
                <AlertTitle>rCTF External Auth isn&apos;t enabled</AlertTitle>
                <AlertDescription>
                  Teams won&apos;t be able to submit until you enable it in{" "}
                  <Link
                    href="/dashboard/integrations"
                    className="underline underline-offset-4"
                  >
                    Integrations
                  </Link>
                  .
                </AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : id ? "Save changes" : "Create form"}
        </Button>
        <Button asChild variant="outline">
          <Link href={id ? `/dashboard/writeups/${id}` : "/dashboard/writeups"}>
            Cancel
          </Link>
        </Button>
      </div>
    </form>
  )
}
