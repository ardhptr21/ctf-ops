import "server-only"

import { z } from "zod"

const applicationSchema = z.object({
  id: z.string(),
  bot: z.object({ username: z.string() }),
})

type LookupResult =
  | { ok: true; applicationId: string; name: string }
  | { ok: false; reason: "invalid_token" | "unavailable" }

/** Asks Discord which bot a token belongs to. */
export async function lookupBot(token: string): Promise<LookupResult> {
  try {
    const response = await fetch(
      "https://discord.com/api/v10/applications/@me",
      {
        headers: {
          Authorization: `Bot ${token}`,
          // Discord requires this format from bots.
          "User-Agent": "DiscordBot (self-hosted, 1.0)",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      }
    )
    if (response.status === 401) return { ok: false, reason: "invalid_token" }
    if (!response.ok) return { ok: false, reason: "unavailable" }

    const application = applicationSchema.parse(await response.json())
    return {
      ok: true,
      applicationId: application.id,
      name: application.bot.username,
    }
  } catch {
    return { ok: false, reason: "unavailable" }
  }
}
