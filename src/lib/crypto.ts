import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto"

import { env } from "@/lib/env"

const ALGORITHM = "aes-256-gcm"
const IV_LENGTH = 12
const TAG_LENGTH = 16

const key = Buffer.from(
  hkdfSync("sha256", env.ENCRYPTION_KEY, "", "ctf-ops:secrets:v1", 32)
)

/** Encrypts a secret for storage. The output is base64: iv, tag, ciphertext. */
export function encrypt(plaintext: string) {
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_LENGTH,
  })
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ])
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64")
}

/** Throws when the value was changed or encrypted with a different key. */
export function decrypt(encrypted: string) {
  const data = Buffer.from(encrypted, "base64")
  const decipher = createDecipheriv(
    ALGORITHM,
    key,
    data.subarray(0, IV_LENGTH),
    { authTagLength: TAG_LENGTH }
  )
  decipher.setAuthTag(data.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH))
  return Buffer.concat([
    decipher.update(data.subarray(IV_LENGTH + TAG_LENGTH)),
    decipher.final(),
  ]).toString("utf8")
}
