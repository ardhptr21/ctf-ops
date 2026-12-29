import "server-only"

import { z } from "zod"

const REQUEST_TIMEOUT_MS = 10_000

const clientInfoResponseSchema = z.object({
  data: z.object({
    id: z.string().min(1),
    name: z.string(),
    redirectUri: z.string(),
  }),
})

const tokenResponseSchema = z.object({
  data: z.object({
    accessToken: z.string().min(1),
    tokenType: z.string().optional(),
  }),
})

const userMeResponseSchema = z.object({
  data: z.object({
    id: z.union([z.string(), z.number()]).transform(String),
    name: z.string().min(1),
    email: z.string().nullish(),
    division: z.string().nullish(),
  }),
})

export type RctfProfile = {
  externalUserId: string
  teamName: string
  email: string
  division: string | null
}

export class RctfAuthError extends Error {
  constructor(
    readonly code:
      | "token_exchange_failed"
      | "profile_failed"
      | "unreachable",
    message: string
  ) {
    super(message)
  }
}

export function buildRctfAuthorizeUrl({
  baseUrl,
  clientId,
  redirectUri,
  state,
}: {
  baseUrl: string
  clientId: string
  redirectUri: string
  state: string
}) {
  const url = new URL(`${baseUrl}/external-auth/authorize`)
  url.searchParams.set("client_id", clientId)
  url.searchParams.set("redirect_uri", redirectUri)
  url.searchParams.set("state", state)
  return url.toString()
}

export async function verifyRctfClient({
  baseUrl,
  clientId,
  expectedRedirectUri,
}: {
  baseUrl: string
  clientId: string
  expectedRedirectUri: string
}): Promise<
  | {
      ok: true
      clientName: string
      redirectUri: string
      redirectUriMatches: boolean
    }
  | { ok: false; error: string }
> {
  let response: Response
  try {
    response = await fetch(
      `${baseUrl}/api/v2/external-auth/clients/${encodeURIComponent(clientId)}`,
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
        redirect: "error",
      }
    )
  } catch {
    return {
      ok: false,
      error: "Couldn't reach the rCTF server. Check the URL and network.",
    }
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    return {
      ok: false,
      error: `rCTF returned HTTP ${response.status} without a JSON response.`,
    }
  }

  if (!response.ok) {
    const message =
      body &&
      typeof body === "object" &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : `HTTP ${response.status}`
    return {
      ok: false,
      error:
        response.status === 404 || response.status === 400
          ? `Client ID wasn't found in rCTF (${message}).`
          : `rCTF returned an error (${message}).`,
    }
  }

  const parsed = clientInfoResponseSchema.safeParse(body)
  if (!parsed.success) {
    return {
      ok: false,
      error: "Unexpected response from rCTF. Check the URL points to rCTF v2.",
    }
  }

  const { name, redirectUri } = parsed.data.data
  return {
    ok: true,
    clientName: name,
    redirectUri,
    redirectUriMatches: redirectUri === expectedRedirectUri,
  }
}

export async function exchangeRctfCode({
  baseUrl,
  clientId,
  clientSecret,
  code,
}: {
  baseUrl: string
  clientId: string
  clientSecret: string
  code: string
}): Promise<string> {
  let response: Response
  try {
    response = await fetch(`${baseUrl}/api/v2/external-auth/token`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ clientId, clientSecret, code }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
      redirect: "error",
    })
  } catch {
    throw new RctfAuthError("unreachable", "Couldn't reach the rCTF server.")
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new RctfAuthError(
      "token_exchange_failed",
      "rCTF rejected the authorization code."
    )
  }

  if (!response.ok) {
    throw new RctfAuthError(
      "token_exchange_failed",
      "rCTF rejected the authorization code."
    )
  }

  const parsed = tokenResponseSchema.safeParse(body)
  if (!parsed.success) {
    throw new RctfAuthError(
      "token_exchange_failed",
      "Unexpected token response from rCTF."
    )
  }

  return parsed.data.data.accessToken
}

export async function fetchRctfProfile({
  baseUrl,
  accessToken,
}: {
  baseUrl: string
  accessToken: string
}): Promise<RctfProfile> {
  let response: Response
  try {
    response = await fetch(`${baseUrl}/api/v2/users/me`, {
      headers: {
        authorization: `Bearer ${accessToken}`,
        accept: "application/json",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
      redirect: "error",
    })
  } catch {
    throw new RctfAuthError("unreachable", "Couldn't reach the rCTF server.")
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new RctfAuthError(
      "profile_failed",
      "Couldn't read the participant profile from rCTF."
    )
  }

  if (!response.ok) {
    throw new RctfAuthError(
      "profile_failed",
      "Couldn't read the participant profile from rCTF."
    )
  }

  const parsed = userMeResponseSchema.safeParse(body)
  if (!parsed.success) {
    throw new RctfAuthError(
      "profile_failed",
      "Unexpected profile response from rCTF."
    )
  }

  return {
    externalUserId: parsed.data.data.id,
    teamName: parsed.data.data.name,
    email: parsed.data.data.email ?? "",
    division: parsed.data.data.division ?? null,
  }
}
