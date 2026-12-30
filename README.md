# CTF OPS

A Discord bot for managing CTFs, set up from a web dashboard. It also collects writeups from teams. One installation serves one Discord server.

Built with [Bun](https://bun.sh), [Next.js](https://nextjs.org), [discord.js](https://discord.js.org), PostgreSQL with [Drizzle](https://orm.drizzle.team), [Better Auth](https://better-auth.com) and [shadcn/ui](https://ui.shadcn.com).

## Development

You need Bun and Docker.

```bash
bun install
cp .env.example .env    # then set the two secrets
docker compose -f compose.dev.yaml up -d --wait
bun run db:migrate
bun run storage:setup          # creates the bucket for writeups
bun run dev
```

Open [localhost:3000](http://localhost:3000) and create the admin account. The design system preview is at [/sandbox](http://localhost:3000/sandbox), on the dev server only.

PostgreSQL and [RustFS](https://rustfs.com) (S3 storage) run in Docker. You can browse the stored files at [localhost:9001](http://localhost:9001/rustfs/console/index.html), signing in with the S3 keys from `.env`.

If Docker runs inside WSL, put `wsl` in front of `docker` and keep a WSL terminal open, or both stop.

| Command                               | Description                                 |
| ------------------------------------- | ------------------------------------------- |
| `bun run dev`                         | Start the dashboard and the bot             |
| `bun run lint`                        | Check the code style                        |
| `bun run typecheck`                   | Check the types                             |
| `bun run db:generate --name <change>` | Create a migration after editing the schema |
| `bun run db:migrate`                  | Apply migrations                            |
| `bun run db:studio`                   | Browse the database                         |
| `bun run storage:setup`               | Create the S3 bucket, CORS & lifecycle rule |
| `bun run storage:cleanup`             | Sweep expired uploads and orphan S3 objects |

The design follows [DESIGN.md](./DESIGN.md).

## Bot setup

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications) and copy the token from its Bot page.
2. In the dashboard, open **Bot settings** and save the token.
3. Click **Add to server**, choose the server, then turn the bot on.

Scheduled messages are only sent while the bot is online. One that is more than a minute late is marked as missed.

## Writeups

Under **Writeups**, create a form for each CTF and choose when it opens and closes. Share its link, and each team uploads one PDF with its name and email. Teams can submit again until the form closes, and every version is kept.

## Production

You need a server with Docker, 2 GB of memory for the build, and a reverse proxy that handles HTTPS.

```bash
git clone https://github.com/ardhptr21/ctf-ops.git
cd ctf-ops
cp .env.production.example .env    # then set the address and the secrets
docker compose up -d --build --wait
```

To collect writeups or attach files to scheduled messages, set the `S3_*` variables to a private bucket (such as Cloudflare R2 or AWS S3) and allow CORS (`PUT`, `GET`, `HEAD`, header `Content-Type`) from your `BETTER_AUTH_URL` origin. Files upload directly from browsers to S3 via presigned URLs, and the bot process sweeps expired or orphaned files automatically.

Point your proxy at `http://127.0.0.1:3000`, then create the admin account **right away**: until it exists, anyone who opens `/setup` can create it. For Nginx:

```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_http_version 1.1;
  proxy_set_header Host $http_host;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_set_header X-Forwarded-For $remote_addr;  # only this address, for the sign-in limit
  proxy_buffering off;
}
```

If your proxy runs in Docker, connect it to the `ctf-ops-prod_default` network and use `http://dashboard:3000`.

To update:

```bash
git pull && docker compose up -d --build --wait
```

### Backups

The database is saved to `backups/` every day, and the newest 7 are kept. Copy them to another machine, together with `ENCRYPTION_KEY` from `.env`. Writeup files aren't included: they stay in your S3 bucket.

To restore one, replacing the current data:

```bash
docker compose stop dashboard bot
docker compose exec backup pg_restore --clean --if-exists --single-transaction -d ctfops /backups/<file>.dump
docker compose up -d --wait
```
