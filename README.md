# PTL-AIMS

Product Trace Limited's Asset Identification and Management System. Read [CLAUDE.md](CLAUDE.md) (rules and scope) and [DESIGN.md](DESIGN.md) (design system) before contributing.

## Stack

Next.js 16 (App Router, Cache Components, Turbopack) · TypeScript strict · PostgreSQL + Drizzle ORM · Auth.js v5 (credentials, roles `admin` / `staff` / `technician`) · Zod · Tailwind CSS v4 + shadcn/ui · Serwist PWA · Vitest · pnpm · Railway.

## Local setup

Requires Node 22.12+, pnpm 10 and PostgreSQL 14+.

```bash
pnpm install
cp .env.example .env          # then fill in AUTH_SECRET and DEMO_PASSWORD
createdb ptl_aims             # or point DATABASE_URL at any Postgres
pnpm db:migrate               # apply migrations
pnpm db:seed                  # demo users: admin@ / staff@ / tech@demo.ptl.test
pnpm dev                      # http://localhost:3000
```

Generate a secret with `openssl rand -base64 32`. The demo users all sign in with `DEMO_PASSWORD` from your `.env`.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` / `build` / `start` | Next.js dev server, production build, production server |
| `pnpm lint` / `typecheck` / `test` | ESLint, route typegen + `tsc`, Vitest. All three must pass before handing work back. |
| `pnpm db:generate` | Create a migration from `src/db/schema.ts` into `src/db/migrations/` |
| `pnpm db:migrate` | Apply pending migrations (also Railway's pre-deploy command) |
| `pnpm db:seed` | Upsert the demo data |
| `pnpm db:studio` | Drizzle Studio |

## Layout

```
src/app/            routes (scan profile will live at src/app/a/[assetId]/)
src/app/sw.ts       service worker source, served at /serwist/sw.js
src/db/             Drizzle schema, client, migrations
src/lib/            domain logic (roles, passwords, env, session guards)
src/components/     UI; src/components/ui/ is shadcn output
scripts/            migrate (plain JS, runs on Railway) and seed
```

## PWA

The service worker caches the app shell only: build assets, fonts, icons and the `/~offline` page. Pages, RSC payloads and API responses always go to the network so asset and user data never sit in a shared phone's cache. It is disabled in `pnpm dev`; test it with `pnpm build && pnpm start`.

## Deploying to Railway

1. Create a project with a **Postgres** service and a service from this repo.
2. On the app service set variables: `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `AUTH_SECRET`, `APP_URL` (the public https URL). Do not set `DEMO_PASSWORD` in production unless you are seeding a demo.
3. `railway.json` builds with Railpack, runs `pnpm db:migrate` as the pre-deploy command, starts with `pnpm start`, and health-checks `/api/health`.
4. To load demo users on a demo environment, run `pnpm db:seed` once with `railway run`.
