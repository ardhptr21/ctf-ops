"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  InfoIcon,
  LogOutIcon,
  PlugZapIcon,
  Trash2Icon,
} from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"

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
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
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
  const [isClearing, startClear] = React.useTransition()
  const [clearOpen, setClearOpen] = React.useState(false)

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

  async function copyCallbackUrl() {
    try {
      await navigator.clipboard.writeText(callbackUrl)
      toast.success("Callback URL copied")
    } catch {
      toast.error("Couldn't copy the callback URL.")
    }
  }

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
      await revokeParticipantSessionsAction()
      toast.success("All participant sessions signed out")
    })
  }

  function handleClearConfig() {
    startClear(async () => {
      await clearExternalAuthAction()
      reset({
        baseUrl: "",
        clientId: "",
        clientSecret: "",
        enabled: false,
      })
      setTestResult(null)
      setClearOpen(false)
      toast.success("External Auth configuration removed")
    })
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
            <Button
              type="button"
              variant="outline"
              onClick={copyCallbackUrl}
            >
              <CopyIcon data-icon="inline-start" />
              Copy
            </Button>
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
                className={
                  testResult.ok && testResult.redirectUriMatches
                    ? undefined
                    : "border-destructive bg-destructive/15"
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
              <Dialog open={clearOpen} onOpenChange={setClearOpen}>
                <DialogTrigger asChild>
                  <Button type="button" variant="outline" size="sm">
                    <Trash2Icon data-icon="inline-start" />
                    Remove
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Remove rCTF External Auth?</DialogTitle>
                    <DialogDescription>
                      Deletes the saved credentials and signs out all
                      participants.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline">Cancel</Button>
                    </DialogClose>
                    <Button
                      variant="destructive"
                      disabled={isClearing}
                      onClick={handleClearConfig}
                    >
                      {isClearing ? "Removing…" : "Remove"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
