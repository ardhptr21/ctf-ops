import { authClient } from "@/lib/auth/client"
import type { LoginValues } from "@/lib/validations/auth"

/** Signs in and opens the dashboard. Returns a message when it fails. */
export async function signIn({ email, password }: LoginValues) {
  const { error } = await authClient.signIn.email({ email, password })

  if (!error) {
    // A full page load drops anything cached while signed out.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/dashboard")
    return
  }
  if (error.status === 401) return "Email or password is incorrect."
  if (error.status === 429) {
    return "Too many attempts. Wait a minute, then try again."
  }
  return "Couldn't sign in. Check your connection and try again."
}
