FROM node:24-slim AS build
COPY --from=oven/bun:1.5.0-slim /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .


FROM build AS build-dashboard
# Placeholders: the build only checks that these exist.
RUN NEXT_OUTPUT=standalone \
    DATABASE_URL=postgresql://build:build@localhost/build \
    BETTER_AUTH_URL=http://localhost:3000 \
    BETTER_AUTH_SECRET=only-for-the-build-only-for-the-build \
    ENCRYPTION_KEY=only-for-the-build-only-for-the-build \
    bun run build


FROM build AS build-bot
RUN bun build src/bot/index.ts src/db/migrate.ts \
    --target=bun --root=src --outdir=dist


FROM node:24-slim AS dashboard
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build-dashboard --chown=node:node /app/.next/standalone ./
COPY --from=build-dashboard --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]


FROM oven/bun:1.5.0-slim AS bot
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build-bot /app/dist ./
COPY drizzle ./drizzle
USER bun
CMD ["bun", "bot/index.js"]
