"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ExternalLinkIcon,
  EyeIcon,
  FileIcon,
  FlaskConicalIcon,
  HardDriveIcon,
  ImageIcon,
  PencilIcon,
  SendIcon,
  XIcon,
} from "lucide-react"
import {
  Controller,
  useForm,
  useWatch,
  type Control,
  type Resolver,
} from "react-hook-form"
import { toast } from "sonner"

import { ChannelOptions } from "@/components/shared/channel-options"
import { FileDropzone } from "@/components/shared/file-dropzone"
import { TextField } from "@/components/shared/text-field"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { WEEKDAYS } from "@/config/weekdays"
import {
  dedupeAttachmentName,
  formatFileSize,
  isPreviewableImage,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_MB,
  MAX_ATTACHMENTS,
  normalizeContentType,
  toAttachmentUrl,
} from "@/lib/attachments"
import type { ChannelGroup, Role } from "@/lib/bot/server"
import type { MemberMention, MentionCatalog } from "@/lib/mentions"
import type { ScheduledMessageWithAttachments } from "@/lib/messages"
import {
  createMessageSchema,
  createTestMessageSchema,
  REPEATS,
  type MessageSaveMode,
  type MessageValues,
} from "@/lib/validations/message"

import { MentionTextarea } from "./mention-textarea"
import { MESSAGE_GRID } from "./message-grid"
import { MessagePreview, type PreviewAttachment } from "./message-preview"

type FormValues = Omit<MessageValues, "embed"> & {
  type: "message" | "embed"
  saveMode: MessageSaveMode
  embed: NonNullable<MessageValues["embed"]>
}

type FormResolver = Resolver<FormValues, unknown, MessageValues>

type AttachmentItem =
  | {
      kind: "saved"
      key: string
      id: string
      fileName: string
      contentType: string
      fileSize: number
      isImage: boolean
      previewUrl: string
    }
  | {
      kind: "pending"
      key: string
      uploadId: string
      fileName: string
      contentType: string
      fileSize: number
      isImage: boolean
      previewUrl?: string
    }
  | {
      kind: "new"
      key: string
      file: File
      fileName: string
      contentType: string
      fileSize: number
      isImage: boolean
      previewUrl?: string
    }

type PresignAttachmentsResponse =
  | {
      ok: true
      messageId: string
      uploads: {
        uploadId: string
        uploadUrl: string
        fileName: string
        contentType: string
        fileSize: number
      }[]
    }
  | { ok: false; error: string }

type SaveResponse =
  | { ok: true; id: string; message: string }
  | {
      ok: false
      error: string
      field?: "channelId" | "time" | "attachments"
    }

async function cancelPendingUploads(uploadIds: string[]) {
  if (uploadIds.length === 0) return
  try {
    await fetch("/api/messages/attachments/presign", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uploadIds }),
    })
  } catch {
    // Background sweeper removes expired pending uploads automatically.
  }
}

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

function createResolver(attachmentCount: number): FormResolver {
  return ({ type, saveMode, ...values }, context, options) => {
    const validateMessage = zodResolver(
      createMessageSchema(attachmentCount, saveMode)
    )
    return validateMessage(
      { ...values, embed: type === "embed" ? values.embed : null },
      context,
      options as unknown as Parameters<typeof validateMessage>[2]
    ) as ReturnType<FormResolver>
  }
}

type MessageFormProps = {
  message?: ScheduledMessageWithAttachments
  botName: string
  isBotOnline: boolean
  testChannelName: string | null
  channelGroups: ChannelGroup[]
  roles: Role[]
  initialMembers: MemberMention[]
  timezone: string
  today: string
  isStorageReady: boolean
}

export function MessageForm({
  message,
  botName,
  isBotOnline,
  testChannelName,
  channelGroups,
  roles,
  initialMembers,
  timezone,
  today,
  isStorageReady,
}: MessageFormProps) {
  const router = useRouter()
  const [attachments, setAttachments] = React.useState<AttachmentItem[]>(() =>
    (message?.attachments ?? []).map((att) => ({
      kind: "saved",
      key: `saved:${att.id}`,
      id: att.id,
      fileName: att.fileName,
      contentType: att.contentType,
      fileSize: att.fileSize,
      isImage: isPreviewableImage(att.contentType, att.fileName),
      previewUrl: `/dashboard/messages/attachment/${att.id}`,
    }))
  )
  const [attachmentError, setAttachmentError] = React.useState<string | null>(
    null
  )
  const [submittingMode, setSubmittingMode] =
    React.useState<MessageSaveMode | null>(null)
  const [isSendingTest, setIsSendingTest] = React.useState(false)
  const [editorView, setEditorView] = React.useState<"write" | "preview">(
    "write"
  )
  const [knownMembers, setKnownMembers] =
    React.useState<MemberMention[]>(initialMembers)
  const [draftMessageId, setDraftMessageId] = React.useState<string | undefined>(
    message?.id
  )
  const objectUrlsRef = React.useRef<Set<string>>(new Set())

  const handleMemberSelect = React.useCallback((member: MemberMention) => {
    setKnownMembers((prev) =>
      prev.some((entry) => entry.id === member.id) ? prev : [...prev, member]
    )
  }, [])

  React.useEffect(() => {
    const urls = objectUrlsRef.current
    return () => {
      for (const url of urls) URL.revokeObjectURL(url)
      urls.clear()
    }
  }, [])

  const resolver = React.useMemo(
    () => createResolver(attachments.length),
    [attachments.length]
  )

  const savedChannel = channelGroups
    .flatMap(({ channels }) => channels)
    .find(({ id }) => id === message?.channelId)
  const {
    control,
    register,
    handleSubmit,
    setError,
    clearErrors,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, MessageValues>({
    resolver,
    defaultValues: {
      type: message?.embed ? "embed" : "message",
      saveMode: "schedule",
      content: message?.content ?? "",
      embed: message?.embed ?? EMPTY_EMBED,
      allowMentions: message?.allowMentions ?? false,
      channelId: savedChannel?.id ?? "",
      date: message ? message.date : today,
      time: message?.time ?? "",
      repeat: message?.repeat ?? "none",
      weekdays: message?.weekdays ?? [],
    },
  })
  const [type, repeat, embedImageUrl, embedThumbnailUrl] = useWatch({
    control,
    name: ["type", "repeat", "embed.imageUrl", "embed.thumbnailUrl"],
  })

  const totalBytes = attachments.reduce((sum, item) => sum + item.fileSize, 0)
  const previewAttachments = React.useMemo<PreviewAttachment[]>(
    () =>
      attachments.map(({ key, fileName, fileSize, isImage, previewUrl }) => ({
        key,
        fileName,
        fileSize,
        isImage,
        previewUrl,
      })),
    [attachments]
  )

  function handleAddFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.target.files ?? [])
    event.target.value = ""
    if (incoming.length === 0) return

    setAttachmentError(null)
    if (attachments.length + incoming.length > MAX_ATTACHMENTS) {
      setAttachmentError(`Attach up to ${MAX_ATTACHMENTS} files.`)
      return
    }

    let nextBytes = totalBytes
    for (const file of incoming) {
      if (file.size === 0) {
        setAttachmentError(`"${file.name}" is empty.`)
        return
      }
      nextBytes += file.size
    }
    if (nextBytes > MAX_ATTACHMENT_BYTES) {
      setAttachmentError(
        `Attachments can be up to ${MAX_ATTACHMENT_MB} MB in total.`
      )
      return
    }

    const usedNames = new Set(attachments.map((item) => item.fileName))
    const additions: AttachmentItem[] = incoming.map((file) => {
      const fileName = dedupeAttachmentName(file.name, usedNames)
      usedNames.add(fileName)
      const contentType = normalizeContentType(file.type, fileName)
      const isImage = isPreviewableImage(contentType, fileName)
      const previewUrl = isImage ? URL.createObjectURL(file) : undefined
      if (previewUrl) objectUrlsRef.current.add(previewUrl)
      return {
        kind: "new",
        key: `new:${crypto.randomUUID()}`,
        file,
        fileName,
        contentType,
        fileSize: file.size,
        isImage,
        previewUrl,
      }
    })

    setAttachments((prev) => [...prev, ...additions])
    clearErrors("content")
  }

  function handleRemoveAttachment(item: AttachmentItem) {
    setAttachmentError(null)
    if (
      (item.kind === "new" || item.kind === "pending") &&
      item.previewUrl
    ) {
      URL.revokeObjectURL(item.previewUrl)
      objectUrlsRef.current.delete(item.previewUrl)
    }
    if (item.kind === "pending") {
      void cancelPendingUploads([item.uploadId])
    }
    setAttachments((prev) => prev.filter((entry) => entry.key !== item.key))

    const refUrl = toAttachmentUrl(item.fileName)
    if (getValues("embed.imageUrl") === refUrl) {
      setValue("embed.imageUrl", "", { shouldDirty: true })
    }
    if (getValues("embed.thumbnailUrl") === refUrl) {
      setValue("embed.thumbnailUrl", "", { shouldDirty: true })
    }
  }

  function toggleEmbedImage(
    field: "embed.imageUrl" | "embed.thumbnailUrl",
    fileName: string
  ) {
    const refUrl = toAttachmentUrl(fileName)
    const current = getValues(field)
    setValue(field, current === refUrl ? "" : refUrl, {
      shouldDirty: true,
      shouldValidate: true,
    })
  }

  async function ensureAttachmentsUploaded(): Promise<{
    targetMessageId: string | undefined
    keepAttachmentIds: string[]
    pendingUploadIds: string[]
  } | null> {
    const keepAttachmentIds = attachments
      .filter(
        (item): item is Extract<AttachmentItem, { kind: "saved" }> =>
          item.kind === "saved"
      )
      .map((item) => item.id)

    const newItems = attachments.filter(
      (item): item is Extract<AttachmentItem, { kind: "new" }> =>
        item.kind === "new"
    )

    let targetMessageId = draftMessageId
    let currentAttachments = attachments

    if (newItems.length > 0) {
      const existingItems = attachments.filter((item) => item.kind !== "new")
      let presignRes: Response
      try {
        presignRes = await fetch("/api/messages/attachments/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messageId: targetMessageId,
            usedNames: existingItems.map((item) => item.fileName),
            existingCount: existingItems.length,
            existingBytes: existingItems.reduce(
              (sum, item) => sum + item.fileSize,
              0
            ),
            files: newItems.map((item) => ({
              fileName: item.fileName,
              contentType: item.contentType,
              fileSize: item.fileSize,
            })),
          }),
        })
      } catch {
        toast.error("Couldn't reach the server. Try again.")
        return null
      }

      let presign: PresignAttachmentsResponse | null = null
      try {
        presign = (await presignRes.json()) as PresignAttachmentsResponse
      } catch {
        presign = null
      }

      if (!presign?.ok) {
        setAttachmentError(
          presign?.error ?? "Could not start the file upload. Try again."
        )
        return null
      }

      targetMessageId = presign.messageId
      setDraftMessageId(targetMessageId)

      const uploadResults = await Promise.allSettled(
        presign.uploads.map(async (slot, index) => {
          const source = newItems[index]
          const putRes = await fetch(slot.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": slot.contentType },
            body: source.file,
          })
          if (!putRes.ok) {
            throw new Error(`Upload failed for "${source.fileName}"`)
          }
          return { source, slot }
        })
      )

      const failed = uploadResults.find(
        (res): res is PromiseRejectedResult => res.status === "rejected"
      )
      if (failed) {
        void cancelPendingUploads(presign.uploads.map((slot) => slot.uploadId))
        setAttachmentError(
          "Could not upload one or more files. Check your connection and try again."
        )
        return null
      }

      const slotByKey = new Map(
        newItems.map((item, index) => [item.key, presign.uploads[index]])
      )
      currentAttachments = attachments.map((item) => {
        if (item.kind !== "new") return item
        const slot = slotByKey.get(item.key)!
        return {
          kind: "pending" as const,
          key: item.key,
          uploadId: slot.uploadId,
          fileName: slot.fileName,
          contentType: slot.contentType,
          fileSize: slot.fileSize,
          isImage: item.isImage,
          previewUrl: item.previewUrl,
        }
      })
      setAttachments(currentAttachments)
    }

    const pendingUploadIds = currentAttachments
      .filter(
        (item): item is Extract<AttachmentItem, { kind: "pending" }> =>
          item.kind === "pending"
      )
      .map((item) => item.uploadId)

    return { targetMessageId, keepAttachmentIds, pendingUploadIds }
  }

  async function handleSendTest() {
    setAttachmentError(null)
    clearErrors(["content", "embed"])

    const current = getValues()
    const candidate = {
      content: current.content,
      embed: current.type === "embed" ? current.embed : null,
    }
    const parsed = createTestMessageSchema(attachments.length).safeParse(
      candidate
    )
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path = issue.path.join(".")
        if (path === "content") {
          setError("content", { message: issue.message })
        } else if (path.startsWith("embed.")) {
          setError(path as `embed.${keyof FormValues["embed"]}`, {
            message: issue.message,
          })
        } else {
          toast.error(issue.message)
        }
      }
      return
    }

    setIsSendingTest(true)
    try {
      const uploaded = await ensureAttachmentsUploaded()
      if (!uploaded) return

      let response: Response
      try {
        response = await fetch("/api/messages/test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: parsed.data.content,
            embed: parsed.data.embed,
            messageId: message?.id,
            draftMessageId: message ? undefined : uploaded.targetMessageId,
            keepAttachmentIds: uploaded.keepAttachmentIds,
            pendingUploadIds: uploaded.pendingUploadIds,
          }),
        })
      } catch {
        toast.error("Couldn't reach the server. Try again.")
        return
      }

      let result: { ok: boolean; message?: string; error?: string; field?: string } | null = null
      try {
        result = (await response.json()) as {
          ok: boolean
          message?: string
          error?: string
          field?: string
        }
      } catch {
        result = null
      }

      if (!result?.ok) {
        const errorMessage =
          result?.error ?? "Could not send the test message. Try again."
        if (result?.field === "attachments") setAttachmentError(errorMessage)
        else toast.error(errorMessage)
        return
      }

      toast.success(result.message ?? "Test message sent")
    } finally {
      setIsSendingTest(false)
    }
  }

  async function submitValues(values: MessageValues, mode: MessageSaveMode) {
    setSubmittingMode(mode)
    setAttachmentError(null)
    try {
      const uploaded = await ensureAttachmentsUploaded()
      if (!uploaded) return

      let response: Response
      try {
        response = await fetch(
          message ? `/api/messages/${message.id}` : "/api/messages",
          {
            method: message ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...values,
              keepAttachmentIds: uploaded.keepAttachmentIds,
              pendingUploadIds: uploaded.pendingUploadIds,
              draftMessageId: message ? undefined : uploaded.targetMessageId,
              mode,
            }),
          }
        )
      } catch {
        toast.error("Couldn't reach the server. Try again.")
        return
      }

      let result: SaveResponse | null = null
      try {
        result = (await response.json()) as SaveResponse
      } catch {
        result = null
      }

      if (!result?.ok) {
        const errorMessage =
          result?.error ?? "Could not save the message. Try again."
        if (result?.field === "attachments") {
          setAttachmentError(errorMessage)
        } else if (result?.field) {
          setError(result.field, { message: errorMessage })
        } else {
          toast.error(errorMessage)
        }
        return
      }

      toast.success(result.message)
      router.push("/dashboard/messages")
      router.refresh()
    } finally {
      setSubmittingMode(null)
    }
  }

  function submitAs(mode: MessageSaveMode) {
    setValue("saveMode", mode)
    clearErrors(["date", "time", "weekdays"])
    void handleSubmit((values) => submitValues(values, mode))()
  }

  return (
    <form
      method="post"
      noValidate
      className={MESSAGE_GRID}
      onSubmit={(event) => {
        setValue("saveMode", "schedule")
        void handleSubmit((values) => submitValues(values, "schedule"))(event)
      }}
    >
      <Card>
        <Tabs
          value={editorView}
          onValueChange={(next) => setEditorView(next as "write" | "preview")}
          className="gap-0"
        >
          <CardHeader>
            <CardTitle>
              <h2>Message</h2>
            </CardTitle>
            <CardDescription>
              Discord formatting (**bold**) and mentions (#channel, @role,
              @user) work in both types.
            </CardDescription>
            <CardAction>
              <TabsList
                aria-label="Message view"
                className="h-9! dark:bg-background"
              >
                <TabsTrigger value="write" className="gap-1.5 px-3">
                  <PencilIcon className="size-3.5" aria-hidden />
                  Write
                </TabsTrigger>
                <TabsTrigger value="preview" className="gap-1.5 px-3">
                  <EyeIcon className="size-3.5" aria-hidden />
                  Preview
                </TabsTrigger>
              </TabsList>
            </CardAction>
          </CardHeader>
          <CardContent className="pt-6">
            <TabsContent value="write">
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
                        <Controller
                          control={control}
                          name="content"
                          render={({ field: contentField }) => (
                            <MentionTextarea
                              name={contentField.name}
                              label="Text"
                              placeholder="Type # for channels or @ for roles and users"
                              value={contentField.value}
                              onChange={contentField.onChange}
                              onBlur={contentField.onBlur}
                              inputRef={contentField.ref}
                              error={errors.content}
                              channelGroups={channelGroups}
                              roles={roles}
                              onMemberSelect={handleMemberSelect}
                            />
                          )}
                        />
                      </TabsContent>
                      <TabsContent value="embed">
                        <FieldGroup>
                          <TextField
                            label="Title"
                            error={errors.embed?.title}
                            {...register("embed.title")}
                          />
                          <Controller
                            control={control}
                            name="embed.description"
                            render={({ field: descField }) => (
                              <MentionTextarea
                                name={descField.name}
                                label="Description"
                                placeholder="Type # for channels or @ for roles and users"
                                value={descField.value}
                                onChange={descField.onChange}
                                onBlur={descField.onBlur}
                                inputRef={descField.ref}
                                error={errors.embed?.description}
                                channelGroups={channelGroups}
                                roles={roles}
                                onMemberSelect={handleMemberSelect}
                              />
                            )}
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
                            type="text"
                            placeholder="https:// or pick an attached image below"
                            description="Large image below the text. Paste a link or attach an image below."
                            error={errors.embed?.imageUrl}
                            {...register("embed.imageUrl")}
                          />
                          <TextField
                            label="Thumbnail link (optional)"
                            type="text"
                            placeholder="https:// or pick an attached image below"
                            description="Small image in the top right corner. Paste a link or attach an image below."
                            error={errors.embed?.thumbnailUrl}
                            {...register("embed.thumbnailUrl")}
                          />
                          <TextField
                            label="Footer (optional)"
                            error={errors.embed?.footer}
                            {...register("embed.footer")}
                          />
                          <Controller
                            control={control}
                            name="content"
                            render={({ field: contentField }) => (
                              <MentionTextarea
                                name={contentField.name}
                                label="Text above the embed (optional)"
                                description="Put mentions here. Inside an embed they never notify anyone."
                                placeholder="Type # for channels or @ for roles and users"
                                value={contentField.value}
                                onChange={contentField.onChange}
                                onBlur={contentField.onBlur}
                                inputRef={contentField.ref}
                                error={errors.content}
                                channelGroups={channelGroups}
                                roles={roles}
                                onMemberSelect={handleMemberSelect}
                              />
                            )}
                          />
                        </FieldGroup>
                      </TabsContent>
                    </Tabs>
                  )}
                />

            <div className="flex flex-col gap-3">
              {!isStorageReady ? (
                <Alert>
                  <HardDriveIcon aria-hidden />
                  <AlertTitle>File attachments aren&apos;t available</AlertTitle>
                  <AlertDescription>
                    Set the S3 variables in .env, then restart the dashboard to
                    attach files.
                  </AlertDescription>
                </Alert>
              ) : (
                <FileDropzone
                  label="Attachments (optional)"
                  prompt="Drop files here"
                  multiple
                  compact
                  disabled={isSubmitting || attachments.length >= MAX_ATTACHMENTS}
                  description={
                    attachments.length > 0
                      ? `${attachments.length} of ${MAX_ATTACHMENTS} files · ${formatFileSize(totalBytes)} of ${MAX_ATTACHMENT_MB} MB`
                      : `Up to ${MAX_ATTACHMENTS} files, ${MAX_ATTACHMENT_MB} MB total.`
                  }
                  error={
                    attachmentError ? { message: attachmentError } : undefined
                  }
                  onChange={handleAddFiles}
                />
              )}

              {attachments.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {attachments.map((item) => {
                    const refUrl = toAttachmentUrl(item.fileName)
                    const isEmbedImage = embedImageUrl === refUrl
                    const isEmbedThumb = embedThumbnailUrl === refUrl
                    const Icon = item.isImage ? ImageIcon : FileIcon

                    return (
                      <li
                        key={item.key}
                        className="flex flex-wrap items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm"
                      >
                        <Icon
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">
                            {item.fileName}
                          </div>
                          <div className="type-caption text-muted-foreground">
                            {formatFileSize(item.fileSize)}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {type === "embed" && item.isImage && (
                            <>
                              <Button
                                type="button"
                                size="xs"
                                variant={isEmbedImage ? "default" : "outline"}
                                aria-pressed={isEmbedImage}
                                disabled={isSubmitting}
                                onClick={() =>
                                  toggleEmbedImage(
                                    "embed.imageUrl",
                                    item.fileName
                                  )
                                }
                              >
                                Embed image
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant={isEmbedThumb ? "default" : "outline"}
                                aria-pressed={isEmbedThumb}
                                disabled={isSubmitting}
                                onClick={() =>
                                  toggleEmbedImage(
                                    "embed.thumbnailUrl",
                                    item.fileName
                                  )
                                }
                              >
                                Thumbnail
                              </Button>
                            </>
                          )}
                          {item.kind === "saved" && isStorageReady && (
                            <Button
                              asChild
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Open ${item.fileName}`}
                            >
                              <a
                                href={item.previewUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <ExternalLinkIcon />
                              </a>
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Remove ${item.fileName}`}
                            disabled={isSubmitting}
                            onClick={() => handleRemoveAttachment(item)}
                          >
                            <XIcon />
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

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
            </TabsContent>
            <TabsContent value="preview">
              <LivePreview
                control={control}
                botName={botName}
                channelGroups={channelGroups}
                roles={roles}
                members={knownMembers}
                timezone={timezone}
                attachments={previewAttachments}
              />
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Channel and time</h2>
          </CardTitle>
          <CardDescription>
            Times are in {timezone} (optional when saving a draft or sending
            now). Change this in{" "}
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
        <Button type="submit" disabled={isSubmitting || isSendingTest}>
          {isSubmitting && submittingMode === "schedule"
            ? "Saving…"
            : message?.state === "paused"
              ? "Save & resume"
              : message && message.state !== "draft"
                ? "Save changes"
                : "Schedule"}
        </Button>

        {(!message || message.state === "draft") && (
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting || isSendingTest}
            onClick={() => submitAs("draft")}
          >
            {isSubmitting && submittingMode === "draft"
              ? "Saving…"
              : "Save draft"}
          </Button>
        )}

        {message?.state === "paused" && (
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting || isSendingTest}
            onClick={() => submitAs("paused")}
          >
            {isSubmitting && submittingMode === "paused"
              ? "Saving…"
              : "Save paused"}
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting || isSendingTest || !testChannelName}
          title={
            testChannelName
              ? `Send test to #${testChannelName}`
              : "Set a test channel in Bot settings"
          }
          onClick={handleSendTest}
        >
          <FlaskConicalIcon data-icon="inline-start" />
          {isSendingTest ? "Testing…" : "Send test"}
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting || isSendingTest || !isBotOnline}
          title={isBotOnline ? undefined : "Bot is offline"}
          onClick={() => submitAs("send_now")}
        >
          <SendIcon data-icon="inline-start" />
          {isSubmitting && submittingMode === "send_now"
            ? "Sending…"
            : "Send now"}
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
> & {
  control: Control<FormValues, unknown, MessageValues>
  members: MemberMention[]
  attachments: PreviewAttachment[]
}

/** Separate from the form, so typing only renders the preview again. */
function LivePreview({
  control,
  botName,
  channelGroups,
  roles,
  members,
  timezone,
  attachments,
}: LivePreviewProps) {
  const [type, content, embed, date, time] = useWatch({
    control,
    name: ["type", "content", "embed", "date", "time"],
  })
  const catalog = React.useMemo<MentionCatalog>(
    () => ({
      roles,
      channels: channelGroups.flatMap(({ channels }) => channels),
      members,
    }),
    [roles, channelGroups, members]
  )

  return (
    <MessagePreview
      bare
      botName={botName}
      content={content}
      embed={type === "embed" ? embed : null}
      attachments={attachments}
      date={date}
      time={time}
      timezone={timezone}
      catalog={catalog}
    />
  )
}
