import { z } from "zod"

export const REPEATS = ["none", "daily", "weekly", "monthly"] as const
export const MESSAGE_STATES = ["active", "draft", "paused"] as const
export type MessageState = (typeof MESSAGE_STATES)[number]

export const MESSAGE_SAVE_MODES = [
  "schedule",
  "draft",
  "paused",
  "send_now",
] as const
export type MessageSaveMode = (typeof MESSAGE_SAVE_MODES)[number]

const optionalUrl = z.literal("").or(
  z.url({
    protocol: /^https?$/,
    error: "Enter a full link that starts with https://.",
  })
)

const attachmentUrl = z
  .string()
  .regex(
    /^attachment:\/\/[a-zA-Z0-9._-]+$/,
    "Enter a full link that starts with https://."
  )

const optionalImageUrl = optionalUrl.or(attachmentUrl)

// Limits come from Discord.
const embedSchema = z.object({
  title: z.string().trim().max(256, "Use 256 characters or fewer."),
  description: z.string().trim().max(4096, "Use 4,096 characters or fewer."),
  url: z.string().trim().pipe(optionalUrl),
  color: z.string().regex(/^#[\da-f]{6}$/i, "Choose a color."),
  imageUrl: z.string().trim().pipe(optionalImageUrl),
  thumbnailUrl: z.string().trim().pipe(optionalImageUrl),
  footer: z.string().trim().max(500, "Use 500 characters or fewer."),
})

const optionalDate = z.literal("").or(z.iso.date("Choose a date."))
const optionalTime = z
  .literal("")
  .or(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time."))

const messageBaseSchema = z.object({
  content: z.string().trim().max(2000, "Use 2,000 characters or fewer."),
  embed: embedSchema.nullable(),
  allowMentions: z.boolean(),
  channelId: z.string().regex(/^\d{17,20}$/, "Choose a channel."),
  date: optionalDate,
  time: optionalTime,
  repeat: z.enum(REPEATS),
  weekdays: z.array(z.int().min(1).max(7)).max(7),
})

export function createMessageSchema(
  attachmentCount = 0,
  mode: MessageSaveMode = "schedule"
) {
  return messageBaseSchema.superRefine(
    ({ content, embed, date, time, repeat, weekdays }, context) => {
      if (!embed && !content && attachmentCount === 0) {
        context.addIssue({
          code: "custom",
          path: ["content"],
          message: "Write a message or attach a file.",
        })
      }
      if (embed && !embed.title && !embed.description && !embed.imageUrl) {
        context.addIssue({
          code: "custom",
          path: ["embed", "title"],
          message: "Add a title, a description, or an image.",
        })
      }
      if (mode === "schedule") {
        if (!date) {
          context.addIssue({
            code: "custom",
            path: ["date"],
            message: "Choose a date.",
          })
        }
        if (!time) {
          context.addIssue({
            code: "custom",
            path: ["time"],
            message: "Choose a time.",
          })
        }
        if (repeat === "weekly" && weekdays.length === 0) {
          context.addIssue({
            code: "custom",
            path: ["weekdays"],
            message: "Choose at least one day.",
          })
        }
      }
    }
  )
}

export function createTestMessageSchema(attachmentCount = 0) {
  return z
    .object({
      content: messageBaseSchema.shape.content,
      embed: embedSchema.nullable(),
    })
    .superRefine(({ content, embed }, context) => {
      if (!embed && !content && attachmentCount === 0) {
        context.addIssue({
          code: "custom",
          path: ["content"],
          message: "Write a message or attach a file.",
        })
      }
      if (embed && !embed.title && !embed.description && !embed.imageUrl) {
        context.addIssue({
          code: "custom",
          path: ["embed", "title"],
          message: "Add a title, a description, or an image.",
        })
      }
    })
}

export type MessageValues = z.infer<typeof messageBaseSchema>
