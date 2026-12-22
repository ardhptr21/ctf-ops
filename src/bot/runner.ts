import {
  Client,
  DiscordjsErrorCodes,
  Events,
  GatewayCloseCodes,
  GatewayIntentBits,
} from "discord.js"

import type { bot } from "@/db/schema"
import { decrypt } from "@/lib/crypto"

type BotRow = typeof bot.$inferSelect
type ConnectionState = Pick<BotRow, "status" | "error" | "appliedRevision">
export type BotReport = ConnectionState & Pick<BotRow, "latencyMs">

const RETRY_BASE_MS = 5_000
const RETRY_MAX_MS = 5 * 60_000

function createDiscordClient() {
  return new Client({ intents: [GatewayIntentBits.Guilds] })
}

/** Keeps one Discord connection in line with the settings in the database. */
export class BotRunner {
  #createClient: () => Client
  #client: Client | null = null
  #retryAt: number | null = null
  #failures = 0
  #report: ConnectionState = {
    status: "offline",
    error: null,
    appliedRevision: -1,
  }

  constructor(createClient = createDiscordClient) {
    this.#createClient = createClient
  }

  get report(): BotReport {
    return { ...this.#report, latencyMs: this.#latencyMs }
  }

  /** The Discord client, while it can be used. */
  get onlineClient() {
    return this.#report.status === "online" ? this.#client : null
  }

  /** Discord.js reports -1 until the first heartbeat, up to 41 seconds in. */
  get #latencyMs() {
    const client = this.onlineClient
    if (!client) return null
    const { ping } = client.ws
    return ping >= 0 ? Math.round(ping) : null
  }

  /** Applies new settings, or retries if a failed connection is due. */
  async sync(row: BotRow) {
    const isChanged = row.revision !== this.#report.appliedRevision
    const isRetryDue = this.#retryAt !== null && Date.now() >= this.#retryAt
    if (!isChanged && !isRetryDue) return

    await this.stop()
    if (isChanged) this.#failures = 0
    this.#report.appliedRevision = row.revision

    if (row.enabled && row.tokenEncrypted) this.#start(row.tokenEncrypted)
  }

  async stop() {
    const client = this.#client
    this.#client = null
    this.#retryAt = null
    this.#setStatus("offline")
    await client?.destroy()
  }

  #start(tokenEncrypted: string) {
    let token: string
    try {
      token = decrypt(tokenEncrypted)
    } catch {
      this.#setStatus("error", "unreadable_token")
      return
    }

    const client = this.#createClient()
    this.#client = client
    this.#setStatus("connecting")

    // Events can still arrive from a client that was already replaced.
    const ifCurrent =
      <Args extends unknown[]>(handler: (...args: Args) => void) =>
      (...args: Args) => {
        if (this.#client === client) handler(...args)
      }

    client.on(
      Events.ClientReady,
      ifCurrent(() => {
        this.#failures = 0
        this.#setStatus("online")
      })
    )
    client.on(
      Events.ShardReconnecting,
      ifCurrent(() => this.#setStatus("connecting"))
    )
    client.on(
      Events.ShardResume,
      ifCurrent(() => this.#setStatus("online"))
    )
    client.on(
      Events.ShardReady,
      ifCurrent(() => this.#setStatus("online"))
    )
    client.on(
      Events.ShardDisconnect,
      ifCurrent(({ code }) =>
        this.#fail(code === GatewayCloseCodes.AuthenticationFailed)
      )
    )
    client.on(Events.Error, (error) => {
      console.error("Discord client error:", error.message)
    })

    // Not awaited: connecting can take a while and must not hold up reports.
    client.login(token).catch(
      ifCurrent((error: unknown) => {
        console.error(
          "Could not connect to Discord:",
          error instanceof Error ? error.message : "unknown error"
        )
        this.#fail(
          error instanceof Error &&
            "code" in error &&
            error.code === DiscordjsErrorCodes.TokenInvalid
        )
      })
    )
  }

  /** A rejected token stays rejected, so only other failures are retried. */
  #fail(isTokenInvalid: boolean) {
    const client = this.#client
    this.#client = null
    void client?.destroy()

    if (isTokenInvalid) {
      this.#setStatus("error", "invalid_token")
      return
    }
    this.#setStatus("error", "connection_failed")
    this.#retryAt =
      Date.now() + Math.min(RETRY_BASE_MS * 2 ** this.#failures, RETRY_MAX_MS)
    this.#failures += 1
  }

  #setStatus(status: BotReport["status"], error: BotReport["error"] = null) {
    if (status !== this.#report.status || error !== this.#report.error) {
      console.log(`Bot is ${status}${error ? ` (${error})` : ""}`)
    }
    this.#report.status = status
    this.#report.error = error
  }
}
