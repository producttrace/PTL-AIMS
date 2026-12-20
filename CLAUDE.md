# CLAUDE.md: PTL-AIMS

Rules for anyone (human or Claude) working in this repository. Read this first. If a rule here conflicts with a request, ask before breaking it.

## What this is

PTL-AIMS is Product Trace Limited's Asset Identification and Management System. Every asset gets a permanent Asset ID and a QR label. Scanning the label opens the asset's digital profile. Everything that happens to the asset is recorded in a history that cannot be erased or rewritten.

**Current goal: a vertical-slice MVP for a client demo.** Prove the concept end to end before building the full system. Prefer a working, polished slice over breadth.

## Git: Mophat reviews before anything is committed or pushed

- Claude may use git freely in the working tree: `status`, `diff`, `log`, `branch`, `checkout -b`, `add`, `stash`, and so on.
- **No commit and no push until Mophat has reviewed the changes and said to go ahead.** When a piece of work is ready, Claude shows a summary and the diff, proposes a commit message, and waits. Approval covers that reviewed change only; new changes after it need a fresh review.
- Never rewrite shared history: no `push --force`, no rebasing or resetting commits that are already pushed, no deleting remote branches, without Mophat asking for it.
- Work on a feature branch, not directly on `main`, unless Mophat says otherwise.
- Never commit secrets. `.env*` files (except `.env.example`) stay in `.gitignore`.

## MVP scope

In scope, in this order:

1. **Asset templates, then register an asset from one.** Different kinds of assets need different fields, so registration is driven by templates, not one fixed form (see Asset templates below). The user picks a built-in template, copies and adapts one, or designs their own and saves it, then fills in the form that template generates.
2. **Permanent Asset ID** issued by the server on registration, format `AST-000001` (zero-padded, sequential, never reused, never edited).
3. **QR label**: printable label showing the QR code, Asset ID and asset name. The QR encodes a stable URL: `https://<host>/a/AST-000001`.
4. **Scan to profile**: scanning with a phone camera (or the in-app scanner) opens `/a/[assetId]`, with role-based views (see Privacy).
5. **Record events**: assign, move, verify, maintain.
6. **History**: a hash-chained, append-only timeline on the profile, with a visible "chain verified" check.
7. **Geo-referencing**: locations and assets carry map coordinates so technicians know exactly where an asset is (see Location and maps below).

Out of scope for the MVP (do not build unless asked): approval workflows, disposal, geofence verification (checking a GPS fix against the expected location and flagging mismatches; capturing and showing positions is in scope), external integrations (ERP, HR, finance), reporting and dashboards beyond a simple asset list, bulk import, multi-tenancy, offline writes.

## Stack

All JavaScript/TypeScript, one Next.js app for frontend and backend, deployed on Railway.

| Concern | Choice |
|---|---|
| Language | TypeScript, `strict: true` |
| Framework | Next.js (App Router), Server Components and Server Actions / Route Handlers. No separate backend service. |
| Database | PostgreSQL on Railway |
| ORM / migrations | Drizzle ORM + drizzle-kit |
| Auth | Auth.js (NextAuth v5) with roles: `admin`, `staff`, `technician` |
| Validation | Zod, on every server input |
| UI | Tailwind CSS v4 + shadcn/ui, lucide-react icons. Follow `DESIGN.md` for all UI. |
| PWA | Serwist (`@serwist/next`), installable, caches the app shell only |
| QR | `qrcode` to generate, `html5-qrcode` for the in-app scanner |
| Maps | `leaflet` (loaded in the browser only), raster tiles from `NEXT_PUBLIC_MAP_TILE_URL` (OSM's public tiles by default: fine for a demo, use a tile provider in production) |
| Hashing | Node `crypto` (SHA-256) |
| Package manager | pnpm |
| Hosting | Railway: one web service + one Postgres. Migrations run as the pre-deploy command. |

Do not add a new dependency, service or framework without asking. Prefer what's above, or the platform, over new libraries.

## Conventions

- Folder layout (App Router):
  - `src/app/` routes. `src/app/a/[assetId]/` is the scan/profile page.
  - `src/db/` Drizzle schema, client and migrations.
  - `src/lib/` domain logic (asset IDs, hash chain, permissions, QR).
  - `src/components/` UI; `src/components/ui/` is shadcn output.
- Business rules live in `src/lib/`, not in components or route files. Pages call functions; functions enforce rules.
- Every server action and route handler: validate input with Zod, check the session and role, then act. Never trust the client for role or Asset ID.
- Database access is server-only. Never import the DB client into a client component.
- Times are stored in UTC (`timestamptz`) and shown in the viewer's local time.
- All UI follows `DESIGN.md` (colour tokens, typography, layouts, component variants). Never hard-code colours in components.
- Keep components small. Name files in kebab-case, React components in PascalCase.
- Config comes from environment variables, documented in `.env.example`. Required: `DATABASE_URL`, `AUTH_SECRET`, `APP_URL` (the base used in QR URLs).

## Asset templates

- **Core fields on every asset**, whatever the template: name, category, condition, status, owning department, home location, custodian, acquisition date. These are real columns, because the scan view, events and privacy rules depend on them.
- **Template fields** are everything else (serial number, make/model, IMEI, chassis number, warranty end, purchase cost, and so on). A template is a named list of field definitions. Each definition has: `key`, `label`, `type` (`text`, `number`, `date`, `select`, `boolean`), `required`, `options` (for `select`), `helpText`, and `visibility` (`public`, `technician`, `staff`).
- **Built-in starter templates** ship in the seed: at least IT equipment (laptop/desktop), phone/tablet, vehicle, furniture, and general equipment. Users can use them as they are, duplicate and edit them, or build a new template from scratch and save it for reuse.
- Template values are stored on the asset as JSONB, keyed by field `key`. Validate them on the server with a Zod schema built from the template definition. Never trust the client's idea of which fields exist.
- **Templates are versioned.** Editing a template creates a new version; existing assets keep the version they were registered with, so old records never change shape. An asset stores `templateId` and `templateVersion`.
- Only `admin` and `staff` can create or edit templates. Built-in templates cannot be edited in place, only duplicated.
- Each field's `visibility` feeds `toAssetView` (see Privacy). New custom fields default to `staff` visibility, never `public`.
- Template values are part of the `register` event payload, so they are covered by the hash chain. Later changes to them are new events, never silent edits.
- MVP limits: no conditional fields, no formulas, no file uploads, no nested groups. Keep the template builder a simple list editor.

## Asset IDs

- Generated only on the server, inside the same transaction that creates the asset, from a Postgres sequence. Format with `AST-` + 6-digit zero padding.
- Immutable: no code path may update or delete an Asset ID. Deleting assets is out of scope.
- The QR URL is built from `APP_URL` + `/a/` + Asset ID. Never encode anything else (no internal DB ids, no data) in the QR.

## Privacy: role-based scan views

The `/a/[assetId]` page shows different data depending on who is looking. Filtering happens **on the server**: fields a viewer may not see are never sent to the browser, not just hidden with CSS.

| Field group | Public (not signed in) | Technician | Staff / Admin |
|---|---|---|---|
| Asset ID, name, category, make/model, condition, status | yes | yes | yes |
| Owning organisation / department name | yes | yes | yes |
| "Report found / contact asset office" action | yes | yes | yes |
| Location (home and current), including map coordinates, the map and directions | **no** | yes | yes |
| Custodian name | **no** | yes | yes |
| Custodian contact details | no | yes | yes |
| Serial number | no | yes | yes |
| Financial data (cost, value) | no | no | yes |
| Full event history | no (only "last verified" date) | yes | yes |
| Template fields | only those marked `public` | `public` + `technician` | all |

- Write one function (e.g. `toAssetView(asset, role)`) that returns only the allowed fields, and use it everywhere an asset is shown. Add a test for each role.
- When in doubt, hide it from public. Kenya's Data Protection Act 2019 applies to custodian data.
- Public scans must not reveal whether an asset is missing, flagged or where it is.

## History: append-only and hash-chained

- Every change to an asset is an **event** row: `assetId`, `type` (`register`, `assign`, `move`, `verify`, `maintain`), `payload` (JSON), `actorId`, `occurredAt`, `prevHash`, `hash`.
- **Never UPDATE or DELETE an event.** Corrections are new events that reference the one they correct. Enforce this in the database as well: revoke UPDATE/DELETE on the events table for the app role, or add a trigger that rejects them.
- The asset's current state (custodian, location, status) is derived from or updated alongside events, in one transaction. No state change without an event.
- `hash = SHA-256(prevHash + canonical JSON of the event fields)`. The first event per asset uses a fixed genesis value as `prevHash`. Canonical JSON means sorted keys and no whitespace, so the hash is reproducible.
- The chain is per asset. Appending must lock the asset's latest event (e.g. `SELECT ... FOR UPDATE`) so two writes can't fork the chain.
- Provide `verifyChain(assetId)` and show its result on the profile. Test that editing any past event breaks verification.

## Location and maps

- Locations on the managed list can have a map pin (latitude/longitude, WGS 84), set by admin and staff at /lists. A list pin is reference data and can be corrected.
- An asset's own position comes only from events: `register`, `verify` and `move` may carry a `position` (`lat`, `lng`, optional `accuracyM`, `source`: `device` GPS or `map` pin placed by hand). It is in the event payload, so the hash chain covers it, and the asset row keeps the latest one for display.
- A move, or a verify at a different location, without a new pin clears the old pin, so nobody is sent to a stale spot. The map then shows the current location's list pin instead.
- Coordinates are rounded to 6 decimal places (about 11 cm) before hashing. The device's location is only read when the user taps "Use my location"; explain the browser prompt next to the button. Geolocation needs https (or localhost).
- Maps, coordinates and the "Get directions" link follow the Location row of the privacy table: never on public scans, filtered in `toAssetView`.

## PWA

- One web app with PWA support; no separate mobile app.
- Installable (manifest, icons). The service worker caches static assets and the app shell. Do not cache API responses or asset data that could leak between users on a shared phone.
- The scan flow must work well on a phone browser: large tap targets, camera permission prompt explained.

## Quality bar

- `pnpm lint`, `pnpm typecheck` and `pnpm test` should pass before handing work back.
- Unit tests (Vitest) are required for: Asset ID generation, `toAssetView` per role (including template field visibility), building and enforcing a template's Zod schema, template versioning, hash chain append and verify.
- Seed script with the built-in templates, a handful of demo assets (starting with AST-000001, an HP laptop on the IT equipment template) and one user per role, so the demo can be reset quickly.
- Keep the demo path fast and clean: pick or design a template, register, print label, scan, see profile, record event, see verified history.

## Working with Claude

- Ask before: adding dependencies, changing the schema of existing tables, changing anything in the privacy table above, or touching scope listed as out of scope.
- Make small, reviewable changes and explain what changed and how to test it.
- Do not commit or push until Mophat has reviewed the change (see Git, above).
