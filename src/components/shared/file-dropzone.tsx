"use client"

import * as React from "react"
import { FileTextIcon, UploadIcon } from "lucide-react"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"

type FileDropzoneProps = Omit<React.ComponentProps<"input">, "type"> & {
  label: string
  prompt: string
  hint?: string
  description?: string
  error?: { message?: string }
  file?: File
  compact?: boolean
}

/** The invisible input covers the whole area, so the browser handles drops. */
export function FileDropzone({
  label,
  prompt,
  hint,
  description,
  error,
  file,
  compact = false,
  ...props
}: FileDropzoneProps) {
  const [isDragging, setIsDragging] = React.useState(false)
  const id = React.useId()
  const messageId = `${id}-message`
  const Icon = file ? FileTextIcon : UploadIcon
  const secondaryText = file
    ? "Drop or click to replace it"
    : (hint ??
      (props.multiple ? "or click to choose files" : "or click to choose it"))

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <input
          id={id}
          type="file"
          aria-invalid={!!error}
          aria-describedby={error || description ? messageId : undefined}
          className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          onDragEnter={() => setIsDragging(true)}
          onDragLeave={() => setIsDragging(false)}
          onDrop={() => setIsDragging(false)}
          {...props}
        />
        <div
          aria-hidden
          data-dragging={isDragging}
          className={`pointer-events-none flex flex-col items-center gap-3 rounded-md border border-dashed border-input bg-background px-4 text-center text-foreground transition-colors peer-hover:border-ring peer-focus-visible:border-ring peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-disabled:opacity-50 peer-aria-invalid:border-destructive data-[dragging=true]:border-ring data-[dragging=true]:bg-violet/15 dark:bg-night dark:data-[dragging=true]:bg-violet/15 ${compact ? "py-6" : "py-8"}`}
        >
          <Icon className="size-5 text-muted-foreground" />
          <div className="flex max-w-full flex-col gap-0.5 text-sm">
            <span className="font-medium wrap-anywhere">
              {file ? file.name : prompt}
            </span>
            <span className="text-muted-foreground">{secondaryText}</span>
          </div>
        </div>
      </div>
      {error ? (
        <FieldError id={messageId} errors={[error]} />
      ) : (
        description && (
          <FieldDescription id={messageId}>{description}</FieldDescription>
        )
      )}
    </Field>
  )
}
