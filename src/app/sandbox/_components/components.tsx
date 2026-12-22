import {
  ArrowRightIcon,
  BotIcon,
  FlagIcon,
  InfoIcon,
  PlusIcon,
  PuzzleIcon,
  UsersIcon,
} from "lucide-react"

import { Logo, LogoMark } from "@/components/brand/logo"
import { CodeBlock } from "@/components/shared/code-block"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge, type Status } from "@/components/shared/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { Section, Specimen } from "./section"

const BUTTON_VARIANTS = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "token",
  "destructive",
  "link",
] as const

const BADGE_VARIANTS = [
  "default",
  "secondary",
  "token",
  "violet",
  "lime",
  "destructive",
  "outline",
  "ghost",
  "link",
] as const

const CARD_VARIANTS = ["default", "featured", "spotlight"] as const

const STATUSES: Status[] = [
  "live",
  "upcoming",
  "ended",
  "draft",
  "connecting",
  "online",
  "offline",
  "error",
  "scheduled",
  "sending",
  "sent",
  "missed",
  "failed",
]

const CHALLENGES = [
  { name: "baby-rop", category: "pwn", points: 100, solves: 42 },
  { name: "cookie-jar", category: "web", points: 250, solves: 17 },
  { name: "lost-prime", category: "crypto", points: 500, solves: 3 },
]

export function Buttons() {
  return (
    <Section
      id="buttons"
      title="Buttons"
      description="One primary button per page. Press and hold to see the pressed state."
    >
      <Specimen label="Variants">
        {BUTTON_VARIANTS.map((variant) => (
          <Button key={variant} variant={variant}>
            {variant}
          </Button>
        ))}
      </Specimen>
      <Specimen label="Disabled">
        {BUTTON_VARIANTS.map((variant) => (
          <Button key={variant} variant={variant} disabled>
            {variant}
          </Button>
        ))}
      </Specimen>
      <Specimen label="Sizes">
        <Button size="xs">xs</Button>
        <Button size="sm">sm</Button>
        <Button>default</Button>
        <Button size="lg">lg</Button>
      </Specimen>
      <Specimen label="Icons">
        <Button>
          <PlusIcon data-icon="inline-start" />
          New event
        </Button>
        <Button variant="outline">
          Continue
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
        <Button size="icon-xs" variant="secondary" aria-label="Add, extra small">
          <PlusIcon />
        </Button>
        <Button size="icon-sm" variant="secondary" aria-label="Add, small">
          <PlusIcon />
        </Button>
        <Button size="icon" variant="secondary" aria-label="Add, default">
          <PlusIcon />
        </Button>
        <Button size="icon-lg" variant="secondary" aria-label="Add, large">
          <PlusIcon />
        </Button>
      </Specimen>
    </Section>
  )
}

export function Badges() {
  return (
    <Section id="badges" title="Badges and alerts">
      <Specimen label="Variants">
        {BADGE_VARIANTS.map((variant) => (
          <Badge key={variant} variant={variant}>
            {variant}
          </Badge>
        ))}
      </Specimen>
      <Specimen label="Event and bot status">
        {STATUSES.map((status) => (
          <StatusBadge key={status} status={status} />
        ))}
      </Specimen>
      <Specimen label="Alert">
        <Alert className="max-w-xl">
          <InfoIcon aria-hidden />
          <AlertTitle>A token is saved</AlertTitle>
          <AlertDescription>
            Enter a new one only to replace it.
          </AlertDescription>
        </Alert>
      </Specimen>
    </Section>
  )
}

export function Cards() {
  return (
    <Section id="cards" title="Cards">
      <Specimen
        label="Variants"
        className="grid items-stretch gap-4 md:grid-cols-3"
      >
        {CARD_VARIANTS.map((variant) => (
          <Card key={variant} variant={variant}>
            <CardHeader>
              <CardTitle className="capitalize">{variant}</CardTitle>
              <CardDescription>Card description</CardDescription>
            </CardHeader>
            <CardContent className="flex-1">
              Card content sits between the header and the footer.
            </CardContent>
            <CardFooter>Card footer</CardFooter>
          </Card>
        ))}
      </Specimen>
      <Specimen
        label="Stat cards"
        className="grid items-stretch gap-4 sm:grid-cols-3"
      >
        <StatCard
          label="Teams"
          value="24"
          icon={UsersIcon}
          hint="6 joined today"
        />
        <StatCard
          variant="featured"
          label="Challenges"
          value="38"
          icon={PuzzleIcon}
          hint="5 categories"
        />
        <StatCard
          variant="spotlight"
          label="Solves"
          value="172"
          icon={FlagIcon}
          hint="Last solve 4 minutes ago"
        />
      </Specimen>
    </Section>
  )
}

export function DataDisplay() {
  return (
    <Section id="data" title="Data display">
      <Specimen label="Table">
        <div className="w-full overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">Challenge</TableHead>
                <TableHead className="px-4">Category</TableHead>
                <TableHead className="px-4 text-right">Points</TableHead>
                <TableHead className="px-4 text-right">Solves</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {CHALLENGES.map((challenge) => (
                <TableRow key={challenge.name}>
                  <TableCell className="px-4 py-3 font-medium">
                    {challenge.name}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <Badge variant="token">{challenge.category}</Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right tabular-nums">
                    {challenge.points}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right tabular-nums">
                    {challenge.solves}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Specimen>
      <Specimen label="Code block" className="grid">
        <CodeBlock
          label="Terminal"
          code={"bun install\nbun run dev"}
          className="min-w-0"
        />
      </Specimen>
      <Specimen label="Empty state" className="grid">
        <EmptyState
          icon={BotIcon}
          title="No bot connected"
          description="Connect a Discord bot to start managing events."
          action={<Button variant="outline">Connect bot</Button>}
        />
      </Specimen>
      <Specimen label="Avatar">
        <Avatar>
          <AvatarFallback>AB</AvatarFallback>
        </Avatar>
        <Avatar>
          <AvatarFallback>CD</AvatarFallback>
        </Avatar>
      </Specimen>
      <Specimen label="Skeleton">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
      </Specimen>
    </Section>
  )
}

export function Navigation() {
  return (
    <Section
      id="navigation"
      title="Navigation"
      description="The sidebar and app header are on the dashboard page."
    >
      <Specimen label="Logo" className="gap-8">
        <Logo />
        <LogoMark />
      </Specimen>
      <Specimen label="Page header" className="grid">
        <PageHeader
          eyebrow="Operations"
          title="Events"
          description="Every CTF your server is playing or hosting."
          actions={<Button variant="outline">Import</Button>}
        />
      </Specimen>
      <Specimen label="Breadcrumb">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#navigation">Events</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Challenges</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </Specimen>
      <Specimen label="Tabs" className="items-start gap-12">
        {(["default", "line"] as const).map((variant) => (
          <Tabs key={variant} defaultValue="details">
            <TabsList variant={variant}>
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="teams">Teams</TabsTrigger>
              <TabsTrigger value="solves">Solves</TabsTrigger>
            </TabsList>
            <TabsContent value="details">Details panel</TabsContent>
            <TabsContent value="teams">Teams panel</TabsContent>
            <TabsContent value="solves">Solves panel</TabsContent>
          </Tabs>
        ))}
      </Specimen>
    </Section>
  )
}
