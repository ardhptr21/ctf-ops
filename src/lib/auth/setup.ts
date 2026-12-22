import "server-only"

import { sql } from "drizzle-orm"

import { db } from "@/db"
import { accounts, users } from "@/db/schema"
import { auth } from "@/lib/auth"
import type { SetupValues } from "@/lib/validations/auth"

// Any constant works, as long as nothing else locks on the same number.
const SETUP_LOCK_ID = 7_283_001

/** Setup is open only while there are no accounts at all. */
export async function needsSetup() {
  const [user] = await db.select({ id: users.id }).from(users).limit(1)
  return !user
}

/** Creates the first account. Returns false if one already exists. */
export async function createFirstUser({
  name,
  email,
  password,
}: Pick<SetupValues, "name" | "email" | "password">) {
  // Skip the expensive hash when setup is already closed.
  if (!(await needsSetup())) return false

  const { password: hasher } = await auth.$context
  const passwordHash = await hasher.hash(password)

  return db.transaction(async (tx) => {
    // Two people submitting at once must not both create an account.
    await tx.execute(sql`select pg_advisory_xact_lock(${SETUP_LOCK_ID})`)
    const [existing] = await tx.select({ id: users.id }).from(users).limit(1)
    if (existing) return false

    const userId = crypto.randomUUID()
    await tx.insert(users).values({ id: userId, name, email })
    await tx.insert(accounts).values({
      id: crypto.randomUUID(),
      userId,
      accountId: userId,
      providerId: "credential",
      password: passwordHash,
    })
    return true
  })
}
