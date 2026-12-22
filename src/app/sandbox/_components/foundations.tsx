import { Section, Specimen } from "./section"

const BRAND_COLORS = [
  "primary",
  "ink-deep",
  "on-primary",
  "accent-lime",
  "accent-pink",
  "accent-violet",
  "accent-violet-deep",
  "accent-violet-mid",
  "surface-canvas-dark",
  "surface-canvas-light",
  "surface-night",
  "surface-press-light",
  "surface-press-stronger",
  "hairline-violet",
  "hairline-cool",
  "hairline-cloud",
  "ink-press",
  "on-dark-muted",
  "on-dark-faint",
  "ring-focus",
]

const SEMANTIC_COLORS = [
  "background",
  "foreground",
  "card",
  "popover",
  "primary",
  "primary-foreground",
  "secondary",
  "muted",
  "muted-foreground",
  "accent",
  "destructive",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
]

const TYPE_ROLES = [
  { className: "type-display-hero", spec: "88 / 700", sample: "Capture" },
  { className: "type-display-large", spec: "60 / 500", sample: "Capture the flag" },
  { className: "type-heading-xl", spec: "30 / 500", sample: "Manage your CTF events" },
  { className: "type-heading-lg", spec: "27 / 500", sample: "Manage your CTF events" },
  { className: "type-heading-md", spec: "24 / 500", sample: "Manage your CTF events" },
  { className: "type-heading-sm", spec: "20 / 600", sample: "Manage your CTF events" },
  { className: "type-body-lg", spec: "16 / 400 / 2.0", sample: "Airy body copy for longer prose." },
  { className: "type-body-strong", spec: "16 / 600", sample: "Emphasized body run." },
  { className: "type-body-md", spec: "16 / 500", sample: "Default body copy for product UI." },
  { className: "type-eyebrow", spec: "15 / 500", sample: "Operations" },
  { className: "type-button-cap", spec: "14 / 700", sample: "New event" },
  { className: "type-button-cap-light", spec: "14 / 500", sample: "Cancel" },
  { className: "type-caption", spec: "14 / 400", sample: "Helper copy and fine print." },
  { className: "type-micro-cap", spec: "10 / 600", sample: "Status label" },
]

const RADII = [
  { className: "rounded-xs", value: "4px" },
  { className: "rounded-sm", value: "6px" },
  { className: "rounded-md", value: "8px" },
  { className: "rounded-lg", value: "10px" },
  { className: "rounded-xl", value: "12px" },
  { className: "rounded-2xl", value: "18px" },
  { className: "rounded-full", value: "9999px" },
]

const SHADOWS = [
  "shadow-level-1",
  "shadow-level-2",
  "shadow-level-3",
  "shadow-level-4",
  "shadow-input-focus",
]

const SPACING = [
  { name: "xxs", px: 2 },
  { name: "xs", px: 4 },
  { name: "sm", px: 8 },
  { name: "md", px: 12 },
  { name: "lg", px: 16 },
  { name: "xl", px: 24 },
  { name: "xxl", px: 32 },
  { name: "section", px: 96 },
]

function Swatches({ names, prefix }: { names: string[]; prefix: string }) {
  return (
    <ul className="grid w-full grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {names.map((name) => (
        <li key={name} className="flex min-w-0 flex-col gap-2">
          <div
            className="h-16 rounded-md border"
            style={{ backgroundColor: `var(${prefix}${name})` }}
          />
          <code className="truncate text-sm" title={name}>
            {name}
          </code>
        </li>
      ))}
    </ul>
  )
}

export function Colors() {
  return (
    <Section
      id="colors"
      title="Colors"
      description="Brand colors are fixed. Semantic colors change with the theme."
    >
      <Specimen label="Brand">
        <Swatches names={BRAND_COLORS} prefix="--brand-" />
      </Specimen>
      <Specimen label="Semantic">
        <Swatches names={SEMANTIC_COLORS} prefix="--" />
      </Specimen>
    </Section>
  )
}

export function Typography() {
  return (
    <Section
      id="typography"
      title="Typography"
      description="Rubik for interface text, Space Grotesk for display. Size in px / weight."
    >
      <ul className="flex flex-col divide-y">
        {TYPE_ROLES.map(({ className, spec, sample }) => (
          <li
            key={className}
            className="grid gap-2 py-4 first:pt-0 md:grid-cols-[14rem_minmax(0,1fr)] md:items-center"
          >
            <div className="flex flex-col">
              <code className="text-sm">{className}</code>
              <span className="type-caption text-muted-foreground">{spec}</span>
            </div>
            <div className="overflow-x-auto">
              <span className={className}>{sample}</span>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}

export function ShapeAndDepth() {
  return (
    <Section id="shape" title="Shape and depth">
      <Specimen label="Radius" className="gap-6">
        {RADII.map(({ className, value }) => (
          <div key={className} className="flex flex-col gap-2">
            <div className={`size-20 border bg-secondary ${className}`} />
            <code className="text-sm">{className}</code>
            <span className="type-caption text-muted-foreground">{value}</span>
          </div>
        ))}
      </Specimen>
      <Specimen label="Elevation" className="gap-8">
        {SHADOWS.map((className) => (
          <div key={className} className="flex flex-col gap-4">
            <div className={`h-20 w-36 rounded-md border bg-card ${className}`} />
            <code className="text-sm">{className}</code>
          </div>
        ))}
      </Specimen>
      <Specimen label="Spacing" className="flex-col items-start gap-2">
        {SPACING.map(({ name, px }) => (
          <div key={name} className="flex items-center gap-4">
            <code className="w-28 text-sm">
              {name} {px}px
            </code>
            <div className="h-4 rounded-xs bg-violet" style={{ width: px }} />
          </div>
        ))}
      </Specimen>
    </Section>
  )
}
