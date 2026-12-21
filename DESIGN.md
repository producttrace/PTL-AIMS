# DESIGN.md: PTL-AIMS design system

The visual rules for every screen in PTL-AIMS. Inspired by the PTL-ERP design reference (PTL's red / yellow / near-black identity and its token-and-contrast discipline), rebuilt for a modern, sleek shadcn/ui look. CLAUDE.md wins if the two ever disagree.

## Look and feel

- **Calm, sharp, confident.** Mostly neutral surfaces, near-black ink, generous white space. PTL red is the signature accent, not the paint. Yellow is a rare highlight.
- **Phone-first for scanning**, desktop-comfortable for the asset office. The scan profile must read in two seconds on a phone in daylight.
- Light and dark mode both first-class, defaulting to the system setting.

## Stack

- shadcn/ui (copied into `src/components/ui/`, not a package) on Radix primitives, Tailwind CSS v4.
- Variants with class-variance-authority (CVA). Compose classes with `cn()` from `src/lib/utils` (clsx + tailwind-merge), never string concatenation.
- Icons: `lucide-react` only.
- Theme: `next-themes` with `attribute="class"`, `defaultTheme="system"`.
- Forms: react-hook-form + `@hookform/resolvers/zod`, reusing the same Zod schemas as the server.
- Tables: `@tanstack/react-table` behind one `src/components/ui/data-table.tsx`.
- Toasts: `sonner`.
- Font: Geist Sans and Geist Mono via `next/font` (no external font requests). Asset IDs and hashes are set in Geist Mono.
- Maps: Leaflet, with pins and accuracy rings styled from tokens in `globals.css` (`.ptl-map-pin`: brand red for the asset's own pin, ink for a location's pin, muted for its home). Map boxes are `rounded-lg border`, `isolate` so Leaflet's z-indexes stay inside them, with scroll-wheel zoom off. Charts are still out of MVP scope.
- Versions: `package.json` is the source of truth. Use the versions the current shadcn CLI installs; don't copy pins from other PTL projects.

## Colour tokens

All colours are CSS custom properties on `:root` and `.dark` in `src/app/globals.css`, exposed to Tailwind through `@theme inline`. **Components never contain hex, rgb or hsl values**; they use token classes (`bg-background`, `text-muted-foreground`, `border-border`, `bg-brand-red`, `text-state-good`). `globals.css` holds the exact values; the table below is the starting palette.

### Core (shadcn) tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | `#FFFFFF` | `#0B0B0F` | Page |
| `--foreground` | `#0B0B0F` | `#F5F5F7` | Body text |
| `--card` / `--popover` | `#FFFFFF` | `#131318` | Raised surfaces |
| `--muted` | `#F4F4F5` | `#1C1C22` | Subtle fills, table stripes |
| `--muted-foreground` | `#5B5B66` | `#A1A1AA` | Secondary text, labels |
| `--border` / `--input` | `#E4E4E7` | `#27272F` | Hairlines, inputs |
| `--primary` | `#111114` | `#F5F5F7` | Primary buttons (ink) |
| `--primary-foreground` | `#FFFFFF` | `#0B0B0F` | Text on primary |
| `--secondary` / `--accent` | `#F4F4F5` | `#1C1C22` | Secondary buttons, hover |
| `--destructive` | `#B42318` | `#F87171` | Irreversible actions, errors |
| `--ring` | `#E10600` | `#FF5A52` | Focus ring (PTL red) |

### Brand tokens (identity only)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--brand-red` | `#E10600` | `#E10600` | Logo mark, active nav indicator, the stripe on QR labels, small identity fills |
| `--brand-red-text` | `#C00000` | `#FF5A52` | Red text or icons when red really is needed |
| `--brand-yellow` | `#FFD000` | `#FFD000` | Rare highlight: "new" badges, the selected scan target, demo callouts. Always with ink text on it. |
| `--brand-ink` | `#111114` | `#111114` | Text on yellow, printed labels |
| `--label-paper` | `#FFFFFF` | `#FFFFFF` | Background of QR labels, on screen and in print, in either theme |

Rules:
- `brand-red` is a **fill**, never body text. White text on it is 4.97:1, enough for buttons and badges. For red text use `text-brand-red-text`, which swaps per theme.
- Never put yellow text on a light background (1.47:1). Yellow is a fill with ink on it (12.8:1).
- Red does not mean "error" in this app. Errors and irreversible actions use `destructive`, a different, deeper red, and always come with an icon and words.
- Don't write `dark:` overrides for anything a token already swaps.

### State tokens

| State | Light | Dark | Classes |
|---|---|---|---|
| Good (verified, chain intact, active) | `#166534` | `#4ADE80` | `text-state-good`, `bg-state-good/10`, `border-l-state-good` |
| Caution (overdue verification, needs a closer look) | `#92400E` | `#FBBF24` | `text-state-caution`, `bg-state-caution/10` |
| Info (in maintenance, in transit) | `#1E40AF` | `#60A5FA` | `text-state-info`, `bg-state-info/10` |
| Error (chain broken, failed action) | `destructive` | `destructive` | `text-destructive`, `bg-destructive/10` |

Contrast checked for every pairing above (WCAG AA needs 4.5:1 for normal text, 3:1 for focus rings and icons):

| Pair | Light | Dark |
|---|---|---|
| foreground / background | 19.6 | 18.0 |
| muted-foreground / background | 6.7 | 7.7 |
| muted-foreground / muted | 6.1 | 6.6 |
| white / brand-red | 4.97 | 4.97 |
| brand-red-text / background | 6.5 | 6.4 |
| ink / brand-yellow | 12.8 | 12.8 |
| ring / background | 4.97 | 6.4 |
| state-good on its 10% tint | 6.1 | 9.7 |
| state-caution on its 10% tint | 6.1 | 10.0 |
| state-info on its 10% tint | 7.4 | 6.9 |
| destructive on its 10% tint | 5.6 | 6.4 |

Keep this honest with a test: `src/app/theme-tokens.test.ts` reads `globals.css`, computes these ratios for both themes and fails below AA, so a nudged token breaks the build, not the page.

Never rely on colour alone. Every status pairs colour with an icon and a word ("Verified", "Chain intact", "Overdue").

## Logo

- The PTL logo (red and yellow tiled globe with black "PTL") lives at `public/brand/ptl-logo.png` and is shown through `PtlMark` (`src/components/ptl-mark.tsx`) everywhere the brand appears.
- In the app it sits on a small `label-paper` tile with a hairline ring, in both themes, so the black lettering stays legible in dark mode. Never recolour or invert it.
- App icons, the favicon and the iOS icon are generated from the same file (`src/app/icon.tsx`, `src/app/apple-icon.tsx`): the logo on white, with margin for maskable icons.

## Typography

| Class | Use |
|---|---|
| `text-xs text-muted-foreground` | Metadata, timestamps, table captions |
| `text-sm` | Body, table cells, form labels |
| `text-base font-medium` | Card titles |
| `text-2xl font-semibold tracking-tight` | Section headings, stat values |
| `text-3xl font-semibold tracking-tight` | Page titles; the asset name on the profile |
| `font-mono text-sm` | Asset IDs (`AST-000001`), hashes (shortened to the first 8 and last 4 characters, full value on hover or copy) |

## Shape, spacing, motion

- Radius: `--radius: 0.75rem`. Inputs and buttons `rounded-md`, cards and dialogs `rounded-xl`, badges and avatars `rounded-full`.
- Depth comes from borders and a subtle `shadow-sm` on cards, not heavy shadows or gradients.
- Page rhythm `space-y-6`; content `mx-auto max-w-6xl px-4 md:px-6 lg:px-8`.
- Tap targets at least 44 px on any screen used on a phone.
- Motion is short (150–200 ms) and purposeful. Respect `prefers-reduced-motion`.

## Layout

- **Staff app:** collapsible sidebar (Assets, Register, Templates, Scan, Users), top bar with search, theme toggle and user menu. On phones the sidebar becomes a sheet.
- **Scan profile (`/a/[assetId]`):** single column, no sidebar. Top to bottom: PTL mark, asset name, mono Asset ID, status badge, key facts card, then (signed-in only) location and custodian, actions, history timeline. Public viewers see a "Sign in for more" link and a "Report found" action, nothing more. No theme toggle on this page.
- **Scanner screen:** keep it light. Only `Button`, `Skeleton` and plain Tailwind around the camera view; no DataTable or Dialog there.
- **History timeline:** vertical line, one node per event with icon (lucide), event type, actor, local time, and a small mono hash. A "Chain intact" (state-good) or "Chain broken" (destructive) banner sits above it.
- **Template builder:** a plain sortable list of field rows (label, type, required, visibility) with a live form preview beside it on desktop and below it on phones.

## QR label (print)

- Print stylesheet with a fixed label size (start with 50 × 30 mm; make it a setting later). Black on white only, no theme colours except a thin `brand-red` stripe and the PTL mark.
- QR on the left with a proper quiet zone, Asset ID in Geist Mono beside it, asset name below, truncated to two lines.

## Components

- Use shadcn components from `src/components/ui/`. Extend them with CVA variants instead of one-off classes.
- `Button` variants: `default` (ink), `secondary`, `outline`, `ghost`, `link`, `destructive`, plus a `brand` variant (red fill, white text) used sparingly, e.g. the main "Register asset" call to action. Navigation buttons use `asChild` with `<Link>`, never `<a>` inside `<Button>`.
- `Badge` variants map to the state tokens: `good`, `caution`, `info`, `destructive`, `neutral`.
- Lists of records use the shared `DataTable`.
- Loading: `Skeleton`, never spinners for whole pages. Empty states get a lucide icon, one sentence, and the next action.

## Don'ts

- No hard-coded colours in components.
- No icons from anywhere but lucide-react.
- No new UI library without asking; extend shadcn/Radix instead.
- No raw class string concatenation; use `cn()`.
- No brand red for errors, and no red text below 4.5:1.
- No theme-specific `dark:` overrides for things tokens handle.
