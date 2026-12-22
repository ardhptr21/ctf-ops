# CTF OPS

Web dashboard for configuring and operating **CTF OPS** (`ctf-ops`), a Discord bot for managing CTF events.

## Stack

- [Bun](https://bun.sh) — runtime and package manager
- [Next.js](https://nextjs.org) (App Router, Cache Components)
- [Tailwind CSS v4](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com) on Radix primitives
- [PostgreSQL](https://www.postgresql.org) with [Drizzle ORM](https://orm.drizzle.team)
- [discord.js](https://discord.js.org) — the bot
- [Better Auth](https://better-auth.com) — email and password login
- [Zod](https://zod.dev) + React Hook Form for schema validation

## Getting started

You need Bun and Docker.

```bash
bun install
cp .env.example .env    # then set BETTER_AUTH_SECRET and ENCRYPTION_KEY
docker compose -f compose.dev.yaml up -d --wait
bun run db:migrate
bun run dev
```

If Docker is installed inside WSL, run `wsl docker compose -f compose.dev.yaml up -d --wait` from Windows instead. WSL stops when no Linux program is using it, which stops the database too, so keep an Ubuntu terminal open while you work.

Open [http://localhost:3000](http://localhost:3000) — the root redirects to `/dashboard`. On first run you are sent to `/setup` to create the admin account.

Open [http://localhost:3000/sandbox](http://localhost:3000/sandbox) to preview the design tokens and components. It only exists on the dev server and returns a 404 in production builds.

## Development database

`compose.dev.yaml` starts PostgreSQL 18 for local development and nothing else.

| Command                                                                  | Description                       |
| ------------------------------------------------------------------------ | --------------------------------- |
| `docker compose -f compose.dev.yaml up -d --wait`                        | Start and wait until it is ready  |
| `docker compose -f compose.dev.yaml stop`                                | Stop and keep the data            |
| `docker compose -f compose.dev.yaml exec postgres psql -U ctfops ctfops` | Open a SQL shell                  |
| `docker compose -f compose.dev.yaml down -v`                             | Remove it and **delete all data** |

To change tables, edit `src/db/schema.ts`, run `bun run db:generate --name <change>`, commit the new file in `drizzle/`, then run `bun run db:migrate`.

## Authentication

- There is no public sign-up. `/setup` creates the first account and closes once any account exists, so open it right after deploying.
- Call `requireUser()` from `src/lib/auth/session.ts` in every protected page and server action. `src/proxy.ts` only checks that a cookie exists.
- Sessions last 7 days and are stored in the database. Sign-in is limited to 5 attempts per minute per IP address.

## Bot

The bot runs in its own process, separate from the dashboard. `bun run dev` starts both. In production, run `bun run start` and `bun run start:bot` side by side.

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications) and copy its token from the Bot page.
2. Save the token in the dashboard under **Bot settings**. It is checked with Discord, then stored encrypted.
3. Use **Add to server** to invite the bot, then turn on the switch.
4. Choose the Discord server the bot works in, also under **Bot settings**.

The dashboard only writes the settings to the database. The bot process reads them every 2 seconds, connects or disconnects, and reports its status back. If several bot processes start, one runs and the others wait.

## Scheduled messages

Under **Scheduled messages**, choose a channel, a time and a normal message or an embed. Messages can be sent once, daily, weekly or monthly.

- Times use the timezone from **General settings**, `UTC` by default. When it changes, scheduled messages keep their date and time but in the new timezone.
- The bot process sends the messages, so it has to be running and online. A message that is more than a minute late is marked as missed and not sent.
- Each run is claimed in the database before it is sent. A crash can lose a message, but never sends it twice.
- Mentions only notify people when **Allow mentions** is on for that message.

## Configuration

Variables are validated at startup in `src/lib/env.ts`.

| Variable             | Required | Description                                       |
| -------------------- | -------- | ------------------------------------------------- |
| `DATABASE_URL`       | Yes      | PostgreSQL connection URL                         |
| `BETTER_AUTH_URL`    | Yes      | Address of the dashboard                          |
| `BETTER_AUTH_SECRET` | Yes      | Signs session cookies, at least 32 characters     |
| `ENCRYPTION_KEY`     | Yes      | Encrypts the bot token, at least 32 characters    |
| `POSTGRES_PORT`      | No       | Host port for the dev database, `5432` by default |

CTF OPS serves a single Discord server per installation, chosen in the dashboard.

## Scripts

| Script                | Description                        |
| --------------------- | ---------------------------------- |
| `bun run dev`         | Start the dashboard and the bot    |
| `bun run dev:web`     | Start only the dashboard           |
| `bun run dev:bot`     | Start only the bot                 |
| `bun run build`       | Production build                   |
| `bun run start`       | Serve the production build         |
| `bun run start:bot`   | Run the bot in production          |
| `bun run lint`        | Lint with ESLint                   |
| `bun run typecheck`   | Type-check with `tsc --noEmit`     |
| `bun run db:generate` | Create a migration from the schema |
| `bun run db:migrate`  | Apply pending migrations           |
| `bun run db:studio`   | Browse the database                |

## Project structure

```
src/
├── app/                 # Routes (dashboard-first, no landing page)
│   └── dashboard/
├── bot/                 # The bot process
├── components/
│   ├── auth/            # Login and setup form pieces
│   ├── brand/           # Logo
│   ├── layout/          # Dashboard shell, sidebar, header, theme toggle
│   ├── providers/       # Theme, tooltip and toaster providers
│   ├── shared/          # App-level building blocks (page header, stat card, …)
│   └── ui/              # shadcn/ui primitives, restyled to DESIGN.md
├── config/              # Site and navigation config
├── db/                  # Drizzle schema and client
├── hooks/
└── lib/                 # Auth, bot, messages, scheduling, env and validation
```

## Design system

All visual decisions follow [`DESIGN.md`](./DESIGN.md). Tokens are defined in
`src/app/globals.css`:

- Brand colors are exposed as Tailwind colors (`bg-night`, `bg-lime`, `text-violet-mid`, …).
- Typography roles are utilities prefixed with `type-` (`type-heading-xl`, `type-button-cap`, `type-micro-cap`, …).
- Radius follows the DESIGN.md scale (`rounded-xs` 4px → `rounded-2xl` 18px).
- The app defaults to the midnight dark canvas; light mode maps to the transactional white canvas.
