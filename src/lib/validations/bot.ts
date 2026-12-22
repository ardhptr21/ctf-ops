import { z } from "zod"

export const botTokenSchema = z.object({
  token: z
    .string()
    .trim()
    .min(1, "Enter the bot token.")
    .regex(
      /^[\w-]+\.[\w-]+\.[\w-]+$/,
      "This isn't a bot token. A bot token has three parts separated by dots."
    ),
})

export type BotTokenValues = z.infer<typeof botTokenSchema>
