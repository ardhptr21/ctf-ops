import { handleSaveMessage } from "./_save"

export function POST(request: Request) {
  return handleSaveMessage(request, null)
}
