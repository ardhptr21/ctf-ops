import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { CircleAlertIcon, CircleCheckIcon, LogInIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  getParticipantSession,
  getRctfSignInUrl,
  sanitizeNextPath,
} from "@/lib/external-auth/session"
import { getExternalAuthSettings } from "@/lib/external-auth/settings"
import { formatDateTime } from "@/lib/schedule"
import { getSettings } from "@/lib/settings"

import { ParticipantSignOutButton } from "./_components/sign-out-button"

export const metadata: Metadata = {
  title: "Sign in with rCTF",
}

const ERROR_MESSAGES: Record<string, string> = {
  disabled: "rCTF sign-in isn't enabled right now.",
  cancelled: "Sign-in was cancelled in rCTF.",
  invalid_state: "Your sign-in session expired. Try signing in again.",
  missing_code: "rCTF didn't return an authorization code. Try again.",
  token_exchange_failed:
    "rCTF rejected the authorization code. Check the client secret and try again.",
  profile_failed: "Couldn't read your team profile from rCTF. Try again.",
  unreachable: "Couldn't reach the rCTF server. Try again in a moment.",
  unknown: "Something went wrong while signing in. Try again.",
}

type RctfAuthPageProps = {
  searchParams: Promise<{ error?: string; next?: string }>
}

export default function RctfAuthPage({ searchParams }: RctfAuthPageProps) {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full max-w-md rounded-xl" />}>
      <RctfAuthContent searchParams={searchParams} />
    </Suspense>
  )
}

async function RctfAuthContent({ searchParams }: RctfAuthPageProps) {
  const [{ error, next }, session, settings, { timezone }] = await Promise.all([
    searchParams,
    getParticipantSession(),
    getExternalAuthSettings(),
    getSettings(),
  ])

  const safeNext = sanitizeNextPath(next)
  if (session && safeNext !== "/auth/rctf") {
    redirect(safeNext)
  }

  const errorMessage = error ? (ERROR_MESSAGES[error] ?? ERROR_MESSAGES.unknown) : null
  const signInUrl = getRctfSignInUrl(safeNext)

  if (session) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <h1>Signed in with rCTF</h1>
            <Badge variant="token">Participant</Badge>
          </CardTitle>
          <CardDescription>
            Your team identity is verified for participant pages.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <Alert role="status">
            <CircleCheckIcon aria-hidden />
            <AlertTitle className="wrap-anywhere">{session.teamName}</AlertTitle>
            <AlertDescription className="wrap-anywhere">
              {session.email || "No email provided by rCTF"}
            </AlertDescription>
          </Alert>

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">rCTF ID</dt>
            <dd className="font-mono text-xs break-all">
              {session.externalUserId}
            </dd>
            {session.division && (
              <>
                <dt className="text-muted-foreground">Division</dt>
                <dd className="wrap-anywhere">{session.division}</dd>
              </>
            )}
            <dt className="text-muted-foreground">Session expires</dt>
            <dd>
              {formatDateTime(session.expiresAt, timezone)} ({timezone})
            </dd>
          </dl>

          <div className="flex flex-wrap gap-3">
            <ParticipantSignOutButton />
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>
          <h1>Participant sign-in</h1>
        </CardTitle>
        <CardDescription>
          Sign in with your rCTF team account to continue.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {errorMessage && (
          <Alert role="alert" className="border-destructive bg-destructive/15">
            <CircleAlertIcon aria-hidden />
            <AlertTitle>Couldn&apos;t sign in</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {settings.enabled ? (
          <Button asChild className="w-full">
            <a href={signInUrl}>
              <LogInIcon data-icon="inline-start" />
              Sign in with rCTF
            </a>
          </Button>
        ) : (
          <Alert>
            <CircleAlertIcon aria-hidden />
            <AlertTitle>Sign-in isn&apos;t available</AlertTitle>
            <AlertDescription>
              Ask an organizer to enable rCTF External Auth in the dashboard.
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
