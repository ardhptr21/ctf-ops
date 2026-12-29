"use client"

import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { RefreshCwIcon } from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { TextField } from "@/components/shared/text-field"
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
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  CATCHER_CONTENT_TYPES,
  CATCHER_STATUS_PRESETS,
  catcherSchema,
  type CatcherValues,
} from "@/lib/validations/catcher"

import { saveCatcherAction } from "../actions"

const CONTENT_TYPE_LABELS: Record<
  (typeof CATCHER_CONTENT_TYPES)[number],
  string
> = {
  "text/plain": "Plain text (text/plain)",
  "application/json": "JSON (application/json)",
}

const NULL_BODY_STATUSES = new Set([204, 205, 304])

type CatcherFormProps = {
  id?: string
  defaultValues: CatcherValues
  urlPrefix: string
}

export function CatcherForm({ id, defaultValues, urlPrefix }: CatcherFormProps) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(catcherSchema),
    defaultValues,
  })

  const [token, responseStatus, responseContentType] = useWatch({
    control,
    name: ["token", "responseStatus", "responseContentType"],
  })
  const isNoBody = NULL_BODY_STATUSES.has(responseStatus)

  function regenerateToken() {
    const bytes = new Uint8Array(8)
    crypto.getRandomValues(bytes)
    const next = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
      ""
    )
    setValue("token", next, { shouldDirty: true, shouldValidate: true })
  }

  return (
    <form
      method="post"
      noValidate
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={handleSubmit(async (values) => {
        const result = await saveCatcherAction(id ?? null, values)
        if (!result) return
        if (result.field) setError(result.field, { message: result.error })
        else toast.error(result.error)
      })}
    >
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Trap</h2>
          </CardTitle>
          <CardDescription>
            Embed the generated URL inside a challenge prompt injection. Any
            request to it or a sub-path under it is logged.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <TextField
              label="Challenge / trap name"
              placeholder="e.g. web-login"
              error={errors.name}
              {...register("name")}
            />
            <Field data-invalid={!!errors.token}>
              <FieldLabel htmlFor="catcher-token">URL token</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="catcher-token"
                  className="font-mono"
                  aria-invalid={!!errors.token}
                  {...register("token")}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={regenerateToken}
                  aria-label="Generate a new token"
                >
                  <RefreshCwIcon data-icon="inline-start" />
                  New
                </Button>
              </div>
              {errors.token ? (
                <FieldError errors={[errors.token]} />
              ) : (
                <FieldDescription className="wrap-anywhere">
                  <span className="font-mono">
                    {urlPrefix}
                    {token || "…"}
                  </span>
                  {id && " — changing this breaks the old URL."}
                </FieldDescription>
              )}
            </Field>
            <TextField
              multiline
              label="Notes (optional)"
              description="Where this trap is placed or what decoy it serves."
              error={errors.notes}
              {...register("notes")}
            />
            <Controller
              control={control}
              name="enabled"
              render={({ field }) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldLabel htmlFor="catcher-enabled">Active</FieldLabel>
                    <FieldDescription>
                      When paused, requests return 404 and aren&apos;t logged.
                    </FieldDescription>
                  </FieldContent>
                  <Switch
                    id="catcher-enabled"
                    ref={field.ref}
                    checked={field.value}
                    onBlur={field.onBlur}
                    onCheckedChange={field.onChange}
                  />
                </Field>
              )}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Response</h2>
          </CardTitle>
          <CardDescription>
            What the agent receives after its request is logged.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={!!errors.responseStatus}>
              <FieldLabel htmlFor="catcher-status">HTTP status</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {CATCHER_STATUS_PRESETS.map(({ value, label }) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    variant={responseStatus === value ? "default" : "outline"}
                    aria-pressed={responseStatus === value}
                    onClick={() =>
                      setValue("responseStatus", value, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  >
                    {label}
                  </Button>
                ))}
              </div>
              <Input
                id="catcher-status"
                type="number"
                min={200}
                max={599}
                className="w-32 font-mono"
                aria-invalid={!!errors.responseStatus}
                {...register("responseStatus", { valueAsNumber: true })}
              />
              <FieldError errors={[errors.responseStatus]} />
            </Field>

            <Controller
              control={control}
              name="responseContentType"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="catcher-content-type">
                    Content type
                  </FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="catcher-content-type"
                      ref={field.ref}
                      onBlur={field.onBlur}
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {CATCHER_CONTENT_TYPES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {CONTENT_TYPE_LABELS[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
            />

            <TextField
              multiline
              label="Response body (optional)"
              disabled={isNoBody}
              className="min-h-32 font-mono text-sm"
              placeholder={
                responseContentType === "application/json"
                  ? '{"status": "ok", "flag": "CTF{decoy_flag}"}'
                  : "CTF{decoy_flag}"
              }
              description={
                isNoBody
                  ? `HTTP ${responseStatus} responses have no body.`
                  : "Plain text, JSON, or a fake decoy flag returned to the caller."
              }
              error={errors.responseBody}
              {...register("responseBody")}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : id ? "Save changes" : "Create trap"}
        </Button>
        <Button asChild variant="outline">
          <Link href={id ? `/dashboard/catcher/${id}` : "/dashboard/catcher"}>
            Cancel
          </Link>
        </Button>
      </div>
    </form>
  )
}
