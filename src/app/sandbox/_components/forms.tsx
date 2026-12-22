"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

import { Section, Specimen } from "./section"

const formSchema = z.object({
  name: z.string().trim().min(3, "Enter at least 3 characters."),
  guildId: z
    .string()
    .trim()
    .regex(/^\d{17,20}$/, "Enter a server ID of 17 to 20 digits."),
  format: z.enum(["jeopardy", "attack-defense"], {
    error: "Choose a format.",
  }),
})

function FormatOptions() {
  return (
    <SelectContent>
      <SelectItem value="jeopardy">Jeopardy</SelectItem>
      <SelectItem value="attack-defense">Attack-defense</SelectItem>
    </SelectContent>
  )
}

function ValidatedForm() {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", guildId: "", format: undefined },
  })

  return (
    <form
      noValidate
      className="w-full max-w-md"
      onSubmit={handleSubmit(() =>
        toast.success("Form is valid", {
          description: "This is a preview, so nothing was saved.",
        })
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="sandbox-name">Event name</FieldLabel>
          <Input
            id="sandbox-name"
            aria-invalid={!!errors.name}
            {...register("name")}
          />
          <FieldError errors={[errors.name]} />
        </Field>
        <Field data-invalid={!!errors.guildId}>
          <FieldLabel htmlFor="sandbox-guild">Discord server ID</FieldLabel>
          <Input
            id="sandbox-guild"
            inputMode="numeric"
            aria-invalid={!!errors.guildId}
            {...register("guildId")}
          />
          <FieldDescription>
            In Discord, right-click your server and choose Copy Server ID.
          </FieldDescription>
          <FieldError errors={[errors.guildId]} />
        </Field>
        <Controller
          control={control}
          name="format"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="sandbox-format">Format</FieldLabel>
              <Select value={field.value ?? ""} onValueChange={field.onChange}>
                <SelectTrigger
                  id="sandbox-format"
                  ref={field.ref}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                  className="w-full"
                >
                  <SelectValue placeholder="Choose a format" />
                </SelectTrigger>
                <FormatOptions />
              </Select>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Button type="submit" className="self-start">
          Validate
        </Button>
      </FieldGroup>
    </form>
  )
}

export function Forms() {
  return (
    <Section id="forms" title="Forms">
      <Specimen label="Inputs" className="grid items-start gap-4 sm:grid-cols-2">
        <Input aria-label="Empty input" placeholder="Placeholder" />
        <Input aria-label="Filled input" defaultValue="Filled value" />
        <Input aria-label="Invalid input" defaultValue="Invalid value" aria-invalid />
        <Input aria-label="Disabled input" defaultValue="Disabled value" disabled />
        <Textarea
          aria-label="Textarea"
          placeholder="Write an announcement"
          className="sm:col-span-2"
        />
      </Specimen>
      <Specimen label="Select">
        {(["default", "violet"] as const).map((variant) => (
          <Select key={variant} defaultValue="jeopardy">
            <SelectTrigger variant={variant} aria-label={`${variant} select`}>
              <SelectValue />
            </SelectTrigger>
            <FormatOptions />
          </Select>
        ))}
      </Specimen>
      <Specimen label="Switch">
        <Switch aria-label="On" defaultChecked />
        <Switch aria-label="Off" />
        <Switch aria-label="Small" size="sm" defaultChecked />
        <Switch aria-label="Disabled" disabled />
      </Specimen>
      <Specimen label="Validation: submit it empty to see the errors">
        <ValidatedForm />
      </Specimen>
    </Section>
  )
}
