import * as React from "react"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

type ControlProps =
  | ({ multiline?: false } & React.ComponentProps<typeof Input>)
  | ({ multiline: true } & React.ComponentProps<typeof Textarea>)

type TextFieldProps = ControlProps & {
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
      <Control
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

function Control({ multiline, ...props }: ControlProps) {
  return multiline ? (
    <Textarea {...(props as React.ComponentProps<typeof Textarea>)} />
  ) : (
    <Input {...(props as React.ComponentProps<typeof Input>)} />
  )
}
