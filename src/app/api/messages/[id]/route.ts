import { z } from "zod"

import { handleSaveMessage } from "../_save"

export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/messages/[id]">
) {
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) {
    return Response.json(
      { ok: false, error: "This message was deleted." },
      { status: 404 }
    )
  }
  return handleSaveMessage(request, id.data)
}
