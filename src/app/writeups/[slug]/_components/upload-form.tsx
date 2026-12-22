"use client"

import * as React from "react"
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
}

export function UploadForm({ slug, maxFileMb }: UploadFormProps) {
  const [progress, setProgress] = React.useState(0)
  const [received, setReceived] = React.useState<{
    team: string
    fileName: string
  } | null>(null)
  const {
    control,
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createSchema(maxFileMb)),
    defaultValues: { team: "", email: "" },
  })
  const files = useWatch({ control, name: "files" })

  if (received) {
    return (
      <div className="flex flex-col items-start gap-6">
        <Alert role="status">
          <CircleCheckIcon aria-hidden />
          <AlertTitle>Writeup received</AlertTitle>
          <AlertDescription className="wrap-anywhere">
            {received.fileName} was submitted for {received.team}.
          </AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => setReceived(null)}>
          Submit a new version
        </Button>
      </div>
    )
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(async ({ files: [file], ...values }) => {
        setProgress(0)
        const error = await uploadWriteup(slug, values, file, setProgress)
        if (error) {
          setError("root", { message: error })
          return
        }
        resetField("files")
        setReceived({ team: values.team, fileName: file.name })
      })}
    >
      <FieldGroup>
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
        <FileDropzone
          label="Writeup"
          prompt="Drop your PDF here"
          file={files?.[0]}
          accept="application/pdf,.pdf"
          description={`One PDF, up to ${maxFileMb} MB. You can submit again until the form closes.`}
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

function createSchema(maxFileMb: number) {
  return submissionSchema.extend({
    files: z
      .custom<FileList>()
      .refine((files) => files?.length === 1, {
        error: "Choose your PDF.",
        abort: true,
      })
      .refine(([file]) => file.name.toLowerCase().endsWith(".pdf"), {
        error: "Choose a PDF file.",
        abort: true,
      })
      .refine(([file]) => file.size <= maxFileMb * 1024 * 1024, {
        error: `This file is larger than ${maxFileMb} MB.`,
      }),
  })
}
