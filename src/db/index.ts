// The dashboard imports this file so the database can't reach client code. The
// bot process runs outside Next.js and imports "@/db/client" directly.
import "server-only"

export { db } from "@/db/client"
