import { FORBIDDEN_MESSAGE, hasFeature } from "@/lib/auth/permissions"
import { getCurrentUser } from "@/lib/auth/session"
import { searchGuildMembers } from "@/lib/bot/server"

const MIN_QUERY_LENGTH = 2
const MAX_QUERY_LENGTH = 32

/** On-demand member prefix search for `@` autocomplete in the message editor. */
export async function GET(request: Request) {
  const user = await getCurrentUser()
  if (!user) {
    return Response.json({ error: "Sign in to continue." }, { status: 401 })
  }
  if (!hasFeature(user, "messages")) {
    return Response.json({ error: FORBIDDEN_MESSAGE }, { status: 403 })
  }

  const query = (new URL(request.url).searchParams.get("q") ?? "").trim()
  if (query.length < MIN_QUERY_LENGTH || query.length > MAX_QUERY_LENGTH) {
    return Response.json({ members: [], restricted: false })
  }

  const result = await searchGuildMembers(query, 8)
  return Response.json(result)
}
