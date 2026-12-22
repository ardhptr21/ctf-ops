export async function register() {
  // Validate configuration at startup. If it is invalid, Next.js logs the
  // problems and answers every request with a 500.
  await import("@/lib/env")
}
