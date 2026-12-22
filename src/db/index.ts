// Keeps the database out of client code. The bot imports "@/db/client".
import "server-only"

export { db } from "@/db/client"
