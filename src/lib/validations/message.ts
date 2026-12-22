import { z } from "zod"

export const REPEATS = ["none", "daily", "weekly", "monthly"] as const

const optionalUrl = z.literal("").or(
  z.url({
    protocol: /^https?$/,
    error: "Enter a full link that starts with https://.",
  })
)

// Limits come from Discord.
const embedSchema = z.object({
  title: z.string().trim().max(256, "Use 256 characters or fewer."),
  description: z.string().trim().max(4096, "Use 4,096 characters or fewer."),
  url: z.string().trim().pipe(optionalUrl),
  color: z.string().regex(/^#[\da-f]{6}$/i, "Choose a color."),
  imageUrl: z.string().trim().pipe(optionalUrl),
  thumbnailUrl: z.string().trim().pipe(optionalUrl),
  footer: z.string().trim().max(500, "Use 500 characters or fewer."),
})

export const messageSchema = z
  .object({
    content: z.string().trim().max(2000, "Use 2,000 characters or fewer."),
    /** Null for a normal message. */
    embed: embedSchema.nullable(),
    allowMentions: z.boolean(),
    channelId: z.string().regex(/^\d{17,20}$/, "Choose a channel."),
    date: z.iso.date("Choose a date."),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time."),
    repeat: z.enum(REPEATS),
    /** 1 is Monday, 7 is Sunday. */
    weekdays: z.array(z.int().min(1).max(7)).max(7),
  })
  .superRefine(({ content, embed, repeat, weekdays }, context) => {
    if (!embed && !content) {
      context.addIssue({
        code: "custom",
        path: ["content"],
        message: "Write a message.",
      })
    }
    if (embed && !embed.title && !embed.description) {
      context.addIssue({
        code: "custom",
        path: ["embed", "title"],
        message: "Add a title or a description.",
      })
    }
    if (repeat === "weekly" && weekdays.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["weekdays"],
        message: "Choose at least one day.",
      })
    }
  })

export type MessageValues = z.infer<typeof messageSchema>
