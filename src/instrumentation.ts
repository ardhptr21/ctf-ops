export async function register() {
  // Validates the environment variables at startup.
  await import("@/lib/env")
}
