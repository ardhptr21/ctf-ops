"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleCheckIcon } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"

import { FileDropzone } from "@/components/shared/file-dropzone"
import { TextField } from "@/components/shared/text-field"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FieldError, FieldGroup } from "@/components/ui/field"
import { submissionSchema } from "@/lib/validations/writeup"

import { uploadWriteup } from "./upload-writeup"

type UploadFormProps = {
  slug: string
  maxFileMb: number
  maxVersions: number
  submittedCount?: number
  participant?: {
    team: string
    email: string
  }
}

export function UploadForm({
  slug,
  maxFileMb,
  maxVersions,
  submittedCount = 0,
  participant,
}: UploadFormProps) {
  const router = useRouter()
  const [progress, setProgress] = React.useState(0)
  const [received, setReceived] = React.useState<{
    team: string
    fileName: string
  } | null>(null)
  const [sessionUploads, setSessionUploads] = React.useState(0)
  const schema = React.useMemo(
    () => createSchema(maxFileMb, Boolean(participant)),
    [maxFileMb, participant]
  )
  const {
    control,
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      team: participant?.team ?? "",
      email: participant?.email ?? "",
    },
  })
  const files = useWatch({ control, name: "files" })

  // When authenticated, `submittedCount` updates via `router.refresh()` after upload.
  const usedCount = participant ? submittedCount : sessionUploads
  const remaining = Math.max(0, maxVersions - usedCount)

  if (received) {
    const canUploadAgain = participant
      ? submittedCount < maxVersions
      : sessionUploads < maxVersions

    return (
      <div className="flex flex-col items-start gap-6">
        <Alert role="status">
          <CircleCheckIcon aria-hidden />
          <AlertTitle>Writeup received</AlertTitle>
          <AlertDescription className="wrap-anywhere">
            {received.fileName} was submitted for {received.team}.
          </AlertDescription>
        </Alert>
        {canUploadAgain && (
          <Button variant="outline" onClick={() => setReceived(null)}>
            Submit a new version
          </Button>
        )}
      </div>
    )
  }

  const dropzoneDescription =
    maxVersions === 1
      ? `One PDF, up to ${maxFileMb} MB. You can only submit once.`
      : participant
        ? `One PDF, up to ${maxFileMb} MB. ${remaining} of ${maxVersions} uploads remaining.`
        : `One PDF, up to ${maxFileMb} MB. Up to ${maxVersions} versions per team.`

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(async ({ files: [file], team, email }) => {
        setProgress(0)
        const error = await uploadWriteup(
          slug,
          participant ? null : { team, email },
          file,
          setProgress
        )
        if (error) {
          setError("root", { message: error })
          return
        }
        resetField("files")
        setSessionUploads((count) => count + 1)
        setReceived({ team: participant?.team ?? team, fileName: file.name })
        if (participant) router.refresh()
      })}
    >
      <FieldGroup>
        {!participant && (
          <>
            <TextField
              label="Team name"
              description="Use the same name each time you submit."
              disabled={isSubmitting}
              error={errors.team}
              {...register("team")}
            />
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              disabled={isSubmitting}
              error={errors.email}
              {...register("email")}
            />
          </>
        )}
        <FileDropzone
          label="Writeup"
          prompt="Drop your PDF here"
          file={files?.[0]}
          accept="application/pdf,.pdf"
          description={dropzoneDescription}
          disabled={isSubmitting}
          error={errors.files}
          {...register("files")}
        />
        <FieldError errors={[errors.root]} />
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? getPendingLabel(progress) : "Submit writeup"}
        </Button>
      </FieldGroup>
    </form>
  )
}

function getPendingLabel(progress: number) {
  return progress < 1 ? `Uploading ${Math.floor(progress * 100)}%` : "Saving…"
}

function createSchema(maxFileMb: number, isAuthenticated: boolean) {
  const files = z
    .custom<FileList>()
    .refine((list) => list?.length === 1, {
      error: "Choose your PDF.",
      abort: true,
    })
    .refine(([file]) => file.name.toLowerCase().endsWith(".pdf"), {
      error: "Choose a PDF file.",
      abort: true,
    })
    .refine(([file]) => file.size <= maxFileMb * 1024 * 1024, {
      error: `This file is larger than ${maxFileMb} MB.`,
    })

  if (isAuthenticated) {
    return z.object({
      team: z.string(),
      email: z.string(),
      files,
    })
  }
  return submissionSchema.extend({ files })
}
