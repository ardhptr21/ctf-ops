import * as React from "react"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

type TextFieldProps = React.ComponentProps<typeof Input> & {
  label: string
  description?: string
  error?: { message?: string }
}

/** Labelled input wired up for React Hook Form's `register`. */
export function TextField({
  label,
  description,
  error,
  ...props
}: TextFieldProps) {
  const id = React.useId()
  // The error replaces the description, so one id covers whichever is shown.
  const messageId = `${id}-message`

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        aria-invalid={!!error}
        aria-describedby={error || description ? messageId : undefined}
        {...props}
      />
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
