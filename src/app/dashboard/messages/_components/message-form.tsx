"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Controller,
  useForm,
  useWatch,
  type Control,
  type Resolver,
} from "react-hook-form"
import { toast } from "sonner"

import { TextField } from "@/components/shared/text-field"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { WEEKDAYS } from "@/config/weekdays"
import type { ChannelGroup, Role } from "@/lib/bot/server"
import type { ScheduledMessage } from "@/lib/messages"
import {
  messageSchema,
  REPEATS,
  type MessageValues,
} from "@/lib/validations/message"

import { saveMessageAction } from "../actions"
import { MESSAGE_GRID } from "./message-grid"
import { MessagePreview } from "./message-preview"

/** Keeps the embed fields when switching to a normal message and back. */
type FormValues = Omit<MessageValues, "embed"> & {
  type: "message" | "embed"
  embed: NonNullable<MessageValues["embed"]>
}

type FormResolver = Resolver<FormValues, unknown, MessageValues>

const EMPTY_EMBED: FormValues["embed"] = {
  title: "",
  description: "",
  url: "",
  color: "#6a5fc1",
  imageUrl: "",
  thumbnailUrl: "",
  footer: "",
}

const REPEAT_LABELS: Record<(typeof REPEATS)[number], string> = {
  none: "Doesn't repeat",
  daily: "Every day",
  weekly: "Every week",
  monthly: "Every month",
}

const validateMessage = zodResolver(messageSchema)

/** Leaves the embed out of validation for a normal message. */
const resolver: FormResolver = ({ type, ...values }, context, options) =>
  validateMessage(
    { ...values, embed: type === "embed" ? values.embed : null },
    context,
    options as unknown as Parameters<typeof validateMessage>[2]
  ) as ReturnType<FormResolver>

type MessageFormProps = {
  /** Leave out to create a new message. */
  message?: ScheduledMessage
  botName: string
  channelGroups: ChannelGroup[]
  roles: Role[]
  timezone: string
  today: string
}

export function MessageForm({
  message,
  botName,
  channelGroups,
  roles,
  timezone,
  today,
}: MessageFormProps) {
  const router = useRouter()
  const savedChannel = channelGroups
    .flatMap(({ channels }) => channels)
    .find(({ id }) => id === message?.channelId)
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, MessageValues>({
    resolver,
    defaultValues: {
      type: message?.embed ? "embed" : "message",
      content: message?.content ?? "",
      embed: message?.embed ?? EMPTY_EMBED,
      allowMentions: message?.allowMentions ?? false,
      channelId: savedChannel?.id ?? "",
      date: message?.date ?? today,
      time: message?.time ?? "",
      repeat: message?.repeat ?? "none",
      weekdays: message?.weekdays ?? [],
    },
  })
  const repeat = useWatch({ control, name: "repeat" })

  return (
    <form
      method="post"
      noValidate
      className={MESSAGE_GRID}
      onSubmit={handleSubmit(async (values) => {
        const result = await saveMessageAction(message?.id ?? null, values)
        if (!result.ok) {
          if (result.field) setError(result.field, { message: result.error })
          else toast.error(result.error)
          return
        }
        toast.success(result.message)
        router.push("/dashboard/messages")
      })}
    >
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Message</h2>
          </CardTitle>
          <CardDescription>
            Discord formatting such as **bold** works in both types.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Tabs
                  value={field.value}
                  onValueChange={field.onChange}
                  className="gap-5"
                >
                  <TabsList
                    aria-label="Message type"
                    className="h-10! dark:bg-background"
                  >
                    <TabsTrigger value="message" className="px-4">
                      Normal message
                    </TabsTrigger>
                    <TabsTrigger value="embed" className="px-4">
                      Embed
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="message">
                    <TextField
                      multiline
                      label="Text"
                      error={errors.content}
                      {...register("content")}
                    />
                  </TabsContent>
                  <TabsContent value="embed">
                    <FieldGroup>
                      <TextField
                        label="Title"
                        error={errors.embed?.title}
                        {...register("embed.title")}
                      />
                      <TextField
                        multiline
                        label="Description"
                        error={errors.embed?.description}
                        {...register("embed.description")}
                      />
                      <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
                        <TextField
                          label="Title link (optional)"
                          type="url"
                          placeholder="https://"
                          error={errors.embed?.url}
                          {...register("embed.url")}
                        />
                        <TextField
                          label="Color"
                          type="color"
                          className="w-20 cursor-pointer p-1"
                          error={errors.embed?.color}
                          {...register("embed.color")}
                        />
                      </div>
                      <TextField
                        label="Image link (optional)"
                        type="url"
                        placeholder="https://"
                        description="Large image below the text."
                        error={errors.embed?.imageUrl}
                        {...register("embed.imageUrl")}
                      />
                      <TextField
                        label="Thumbnail link (optional)"
                        type="url"
                        placeholder="https://"
                        description="Small image in the top right corner."
                        error={errors.embed?.thumbnailUrl}
                        {...register("embed.thumbnailUrl")}
                      />
                      <TextField
                        label="Footer (optional)"
                        error={errors.embed?.footer}
                        {...register("embed.footer")}
                      />
                      <TextField
                        multiline
                        label="Text above the embed (optional)"
                        description="Put mentions here. Inside an embed they never notify anyone."
                        error={errors.content}
                        {...register("content")}
                      />
                    </FieldGroup>
                  </TabsContent>
                </Tabs>
              )}
            />
            <Controller
              control={control}
              name="allowMentions"
              render={({ field }) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldLabel htmlFor="allow-mentions">
                      Allow mentions
                    </FieldLabel>
                    <FieldDescription>
                      When off, mentions are shown but notify nobody.
                    </FieldDescription>
                  </FieldContent>
                  <Switch
                    id="allow-mentions"
                    ref={field.ref}
                    checked={field.value}
                    onBlur={field.onBlur}
                    onCheckedChange={field.onChange}
                  />
                </Field>
              )}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      {/* Beside the form on wide screens, below the text on narrow ones. */}
      <div className="min-w-0 self-stretch xl:col-start-2 xl:row-span-3 xl:row-start-1">
        <div className="xl:sticky xl:top-20 xl:max-h-[calc(100svh-6rem)] xl:overflow-y-auto">
          <LivePreview
            control={control}
            botName={botName}
            channelGroups={channelGroups}
            roles={roles}
            timezone={timezone}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Channel and time</h2>
          </CardTitle>
          <CardDescription>
            Times are in {timezone}. Change this in{" "}
            <Link
              href="/dashboard/settings"
              className="underline underline-offset-4"
            >
              General settings
            </Link>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Controller
              control={control}
              name="channelId"
              render={({ field }) => (
                <Field data-invalid={!!errors.channelId}>
                  <FieldLabel htmlFor="channel">Channel</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="channel"
                      ref={field.ref}
                      onBlur={field.onBlur}
                      aria-invalid={!!errors.channelId}
                      className="w-full"
                    >
                      <SelectValue placeholder="Choose a channel" />
                    </SelectTrigger>
                    <ChannelOptions groups={channelGroups} />
                  </Select>
                  <FieldError errors={[errors.channelId]} />
                </Field>
              )}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label={repeat === "none" ? "Date" : "First date"}
                type="date"
                error={errors.date}
                {...register("date")}
              />
              <TextField
                label="Time"
                type="time"
                error={errors.time}
                {...register("time")}
              />
            </div>
            <Controller
              control={control}
              name="repeat"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="repeat">Repeat</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="repeat"
                      ref={field.ref}
                      onBlur={field.onBlur}
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {REPEATS.map((value) => (
                        <SelectItem key={value} value={value}>
                          {REPEAT_LABELS[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {repeat === "monthly" && (
                    <FieldDescription>
                      On the same day as the first date. Shorter months use
                      their last day.
                    </FieldDescription>
                  )}
                </Field>
              )}
            />
            {repeat === "weekly" && (
              <Controller
                control={control}
                name="weekdays"
                render={({ field }) => (
                  <Field
                    data-invalid={!!errors.weekdays}
                    aria-labelledby="weekdays-label"
                  >
                    <span id="weekdays-label" className="text-sm font-medium">
                      Days
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {WEEKDAYS.map(({ value, short, name }) => {
                        const isOn = field.value.includes(value)
                        return (
                          <Button
                            key={value}
                            type="button"
                            size="sm"
                            variant={isOn ? "default" : "outline"}
                            aria-pressed={isOn}
                            aria-label={name}
                            onClick={() =>
                              field.onChange(
                                isOn
                                  ? field.value.filter((day) => day !== value)
                                  : [...field.value, value].sort()
                              )
                            }
                          >
                            {short}
                          </Button>
                        )
                      })}
                    </div>
                    <FieldError>{errors.weekdays?.message}</FieldError>
                  </Field>
                )}
              />
            )}
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : message ? "Save changes" : "Schedule"}
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard/messages">Cancel</Link>
        </Button>
      </div>
    </form>
  )
}

type LivePreviewProps = Pick<
  MessageFormProps,
  "botName" | "channelGroups" | "roles" | "timezone"
> & { control: Control<FormValues, unknown, MessageValues> }

/** Separate from the form, so typing only renders the preview again. */
function LivePreview({
  control,
  botName,
  channelGroups,
  roles,
  timezone,
}: LivePreviewProps) {
  const [type, content, embed, date, time] = useWatch({
    control,
    name: ["type", "content", "embed", "date", "time"],
  })
  const names = React.useMemo(
    () => ({
      roles: new Map(roles.map(({ id, name }) => [id, name])),
      channels: new Map(
        channelGroups
          .flatMap(({ channels }) => channels)
          .map(({ id, name }) => [id, name])
      ),
    }),
    [roles, channelGroups]
  )

  return (
    <MessagePreview
      botName={botName}
      content={content}
      embed={type === "embed" ? embed : null}
      date={date}
      time={time}
      timezone={timezone}
      names={names}
    />
  )
}

/** Grouped by category, because channel names can be the same. */
function ChannelOptions({ groups }: { groups: ChannelGroup[] }) {
  return (
    <SelectContent position="popper">
      {groups.map(({ category, channels }) => (
        <SelectGroup key={category?.id ?? "none"}>
          <SelectLabel>{category?.name ?? "No category"}</SelectLabel>
          {channels.map(({ id, name }) => (
            <SelectItem key={id} value={id} textValue={name}>
              #{name}
            </SelectItem>
          ))}
        </SelectGroup>
      ))}
    </SelectContent>
  )
}
