# CTF OPS

Web dashboard for configuring and operating **CTF OPS** (`ctf-ops`), a Discord bot for managing CTF events.

## Stack

- [Bun](https://bun.sh) — runtime and package manager
- [Next.js](https://nextjs.org) (App Router, Cache Components)
- [Tailwind CSS v4](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com) on Radix primitives
- [Zod](https://zod.dev) + React Hook Form for schema validation

## Getting started

```bash
bun install
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) — the root redirects to `/dashboard`.

Open [http://localhost:3000/sandbox](http://localhost:3000/sandbox) to preview the design tokens and components. It only exists on the dev server and returns a 404 in production builds.

## Scripts

| Script              | Description                     |
| ------------------- | ------------------------------- |
| `bun run dev`       | Start the dev server            |
| `bun run build`     | Production build                |
| `bun run start`     | Serve the production build      |
| `bun run lint`      | Lint with ESLint                |
| `bun run typecheck` | Type-check with `tsc --noEmit`  |

## Project structure

```
src/
├── app/                 # Routes (dashboard-first, no landing page)
│   └── dashboard/
├── components/
│   ├── brand/           # Logo
│   ├── layout/          # Dashboard shell, sidebar, header, theme toggle
│   ├── providers/       # Theme, tooltip and toaster providers
│   ├── shared/          # App-level building blocks (page header, stat card, …)
│   └── ui/              # shadcn/ui primitives, restyled to DESIGN.md
├── config/              # Site and navigation config
├── hooks/
└── lib/
```

## Design system

All visual decisions follow [`DESIGN.md`](./DESIGN.md). Tokens are defined in
`src/app/globals.css`:

- Brand colors are exposed as Tailwind colors (`bg-night`, `bg-lime`, `text-violet-mid`, …).
- Typography roles are utilities prefixed with `type-` (`type-heading-xl`, `type-button-cap`, `type-micro-cap`, …).
- Radius follows the DESIGN.md scale (`rounded-xs` 4px → `rounded-2xl` 18px).
- The app defaults to the midnight dark canvas; light mode maps to the transactional white canvas.
