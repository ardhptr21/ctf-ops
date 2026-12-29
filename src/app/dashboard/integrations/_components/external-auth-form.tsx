"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  ExternalLinkIcon,
  InfoIcon,
  LogOutIcon,
  PlugZapIcon,
  Trash2Icon,
} from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"

import { ConfirmButton } from "@/components/shared/confirm-button"
import { CopyButton } from "@/components/shared/copy-button"
import { Highlight } from "@/components/shared/highlight"
import { StatusBadge } from "@/components/shared/status-badge"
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
  FieldTitle,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import type { ExternalAuthSettings } from "@/lib/external-auth/settings"
import {
  createExternalAuthSchema,
  type ExternalAuthFormValues,
} from "@/lib/validations/external-auth"

import {
  clearExternalAuthAction,
  revokeParticipantSessionsAction,
  saveExternalAuthAction,
  testExternalAuthAction,
  type TestConnectionResult,
} from "../actions"

type ExternalAuthCardProps = {
  settings: ExternalAuthSettings
  callbackUrl: string
}

export function ExternalAuthCard({
  settings,
  callbackUrl,
}: ExternalAuthCardProps) {
  const [testResult, setTestResult] =
    React.useState<TestConnectionResult | null>(null)
  const [isTesting, startTest] = React.useTransition()
  const [isRevoking, startRevoke] = React.useTransition()

  const resolver = React.useMemo(
    () => zodResolver(createExternalAuthSchema(settings.hasSecret)),
    [settings.hasSecret]
  )

  const {
    control,
    register,
    handleSubmit,
    getValues,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ExternalAuthFormValues>({
    resolver,
    defaultValues: {
      baseUrl: settings.baseUrl,
      clientId: settings.clientId,
      clientSecret: "",
      enabled: settings.enabled,
    },
  })

  function handleTestConnection() {
    setTestResult(null)
    startTest(async () => {
      const { baseUrl, clientId } = getValues()
      const result = await testExternalAuthAction({ baseUrl, clientId })
      setTestResult(result)
    })
  }

  function handleRevokeSessions() {
    startRevoke(async () => {
      const result = await revokeParticipantSessionsAction()
      if (result?.error) toast.error(result.error)
      else toast.success("All participant sessions signed out")
    })
  }

  async function handleClearConfig() {
    const result = await clearExternalAuthAction()
    if (result?.error) return result
    reset({
      baseUrl: "",
      clientId: "",
      clientSecret: "",
      enabled: false,
    })
    setTestResult(null)
  }

  const badgeStatus = !settings.isConfigured
    ? "draft"
    : settings.enabled
      ? "active"
      : "paused"
  const badgeLabel = !settings.isConfigured
    ? "Not configured"
    : settings.enabled
      ? "Active"
      : "Paused"

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-3">
          <h2>rCTF</h2>
          <StatusBadge status={badgeStatus}>{badgeLabel}</StatusBadge>
        </CardTitle>
        <CardDescription>
          Participant sign-in via{" "}
          <a
            href="https://rctf.osec.io"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4"
          >
            rCTF
          </a>
          , separate from admin login.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <Field>
          <FieldTitle>Callback URL</FieldTitle>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 font-mono text-sm break-all">
              {callbackUrl}
            </div>
            <CopyButton
              value={callbackUrl}
              variant="outline"
              label="Copy"
              successMessage="Callback URL copied"
              errorMessage="Couldn't copy the callback URL."
            />
          </div>
          <FieldDescription>Use as the redirect URI in rCTF.</FieldDescription>
        </Field>

        <form
          method="post"
          noValidate
          onSubmit={handleSubmit(async (values) => {
            setTestResult(null)
            const result = await saveExternalAuthAction(values)
            if (!result.ok) {
              if (result.field) {
                setError(result.field, { message: result.error })
              } else {
                toast.error(result.error)
              }
              return
            }
            reset({
              baseUrl: values.baseUrl.trim().replace(/\/+$/, ""),
              clientId: values.clientId.trim(),
              clientSecret: "",
              enabled: values.enabled,
            })
            toast.success("External Auth settings saved")
          })}
        >
          <FieldGroup>
            <TextField
              label="rCTF URL"
              type="url"
              placeholder="https://ctf.example.com"
              description="Base URL of your rCTF instance."
              error={errors.baseUrl}
              {...register("baseUrl")}
            />
            <TextField
              label="Client ID"
              className="font-mono"
              placeholder="11111111-2222-3333-4444-555555555555"
              autoComplete="off"
              spellCheck={false}
              error={errors.clientId}
              {...register("clientId")}
            />
            {settings.hasSecret && (
              <Alert>
                <InfoIcon aria-hidden />
                <AlertTitle>A secret is saved</AlertTitle>
                <AlertDescription>Leave blank to keep it.</AlertDescription>
              </Alert>
            )}
            <TextField
              label={
                settings.hasSecret ? "New client secret (optional)" : "Client secret"
              }
              type="password"
              autoComplete="off"
              spellCheck={false}
              error={errors.clientSecret}
              {...register("clientSecret")}
            />
            <Controller
              control={control}
              name="enabled"
              render={({ field }) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldLabel htmlFor="external-auth-enabled">
                      Enable External Auth
                    </FieldLabel>
                    <FieldDescription>
                      Allow participant sign-in.
                    </FieldDescription>
                  </FieldContent>
                  <Switch
                    id="external-auth-enabled"
                    ref={field.ref}
                    checked={field.value}
                    onBlur={field.onBlur}
                    onCheckedChange={field.onChange}
                  />
                </Field>
              )}
            />

            {testResult && (
              <Alert
                role="status"
                variant={
                  testResult.ok && testResult.redirectUriMatches
                    ? "default"
                    : "destructive"
                }
              >
                {testResult.ok && testResult.redirectUriMatches ? (
                  <CircleCheckIcon aria-hidden />
                ) : (
                  <CircleAlertIcon aria-hidden />
                )}
                <AlertTitle>
                  {testResult.ok
                    ? testResult.redirectUriMatches
                      ? `Connected to "${testResult.clientName}"`
                      : `Callback URL mismatch on "${testResult.clientName}"`
                    : "Connection failed"}
                </AlertTitle>
                <AlertDescription className="wrap-anywhere">
                  {testResult.ok
                    ? testResult.redirectUriMatches
                      ? "Client ID and callback URL match."
                      : `Registered URI is "${testResult.redirectUri}".`
                    : testResult.error}
                </AlertDescription>
              </Alert>
            )}

            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving…" : "Save settings"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isTesting}
                onClick={handleTestConnection}
              >
                <PlugZapIcon data-icon="inline-start" />
                {isTesting ? "Checking…" : "Test connection"}
              </Button>
              {settings.enabled && (
                <Button asChild variant="outline">
                  <a href="/auth/rctf" target="_blank" rel="noreferrer">
                    <ExternalLinkIcon data-icon="inline-start" />
                    Test sign-in
                  </a>
                </Button>
              )}
            </div>
          </FieldGroup>
        </form>

        {settings.isConfigured && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
            <div className="text-sm text-muted-foreground">
              {settings.activeSessions === 0
                ? "No active participant sessions."
                : settings.activeSessions === 1
                  ? "1 active participant session."
                  : `${settings.activeSessions} active participant sessions.`}
            </div>
            <div className="flex flex-wrap gap-2">
              {settings.activeSessions > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isRevoking}
                  onClick={handleRevokeSessions}
                >
                  <LogOutIcon data-icon="inline-start" />
                  {isRevoking ? "Signing out…" : "Sign out all participants"}
                </Button>
              )}
              <ConfirmButton
                trigger={
                  <Button type="button" variant="outline" size="sm">
                    <Trash2Icon data-icon="inline-start" />
                    Remove
                  </Button>
                }
                title="Remove rCTF External Auth?"
                description={
                  <>
                    Deletes the saved <Highlight>rCTF External Auth</Highlight>{" "}
                    credentials and signs out all participants.
                  </>
                }
                confirmLabel="Remove"
                pendingLabel="Removing…"
                successMessage="External Auth configuration removed"
                action={handleClearConfig}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
