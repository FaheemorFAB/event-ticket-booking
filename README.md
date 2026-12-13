# StagePass — Event Ticket Booking System

> **Live Demo:** https://stagepass-box-office.netlify.app  
> **Health Check:** https://stagepass-box-office.netlify.app/api/health  
> Create any patron account directly on `/register` — or run everything locally in 2 minutes using the zero-setup PostgreSQL quick start below (**no Supabase account required**).

StagePass is a full-stack Event Ticket Booking application engineered with strict **Red-Green-Refactor Test-Driven Development (TDD)**, ACID PostgreSQL inventory transactions (`SELECT ... FOR UPDATE`), dual-mode JWT authentication (**zero-setup local PostgreSQL + `jose` HS256 JWT** or **Supabase Auth + JWKS**), and an editorial Light/Dark box-office UI built with Next.js App Router, Material UI, Tailwind CSS v4, GSAP (`ScrollTrigger`), and a custom WebGL GLSL spotlight shader.

---

## Table of Contents

1. [Architecture & Stack Rationale](#architecture--stack-rationale)
2. [Screenshots](#screenshots)
3. [Core Business Rules & Invariants](#core-business-rules--invariants)
4. [REST API Reference](#rest-api-reference)
5. [Local Setup & Running (Zero-Setup Local PostgreSQL or Supabase)](#local-setup--running-zero-setup-local-postgresql-or-supabase)
6. [Test Report & Coverage](#test-report--coverage)
7. [My AI Usage](#my-ai-usage)
8. [Prompt History](#prompt-history)

---

## Architecture & Stack Rationale

```mermaid
flowchart LR
  Web["Next.js 15 App Router Web UI"] -->|HTTPS + Bearer JWT| Api["Express 5 REST API"]
  Api -->|Zero-Setup Local Mode| LocalAuth["scrypt + jose HS256 JWT"]
  Api -->|Cloud Mode| SupaAuth["Supabase Auth v1 + JWKS"]
  Api -->|Transactional SQL + FOR UPDATE| Pg["PostgreSQL 16"]
```

```mermaid
erDiagram
  USERS ||--o{ BOOKINGS : places
  EVENTS ||--o{ BOOKINGS : receives

  USERS {
    uuid id PK
    text name
    text email
    text role
    timestamptz created_at
    timestamptz updated_at
  }

  EVENTS {
    uuid id PK
    text event_code
    text name
    text venue
    text category
    timestamptz date_time
    integer ticket_price_cents
    integer seats_available
    timestamptz created_at
    timestamptz updated_at
  }

  BOOKINGS {
    uuid id PK
    uuid user_id FK
    uuid event_id FK
    integer tickets
    integer total_price_cents
    text status
    timestamptz booked_at
    timestamptz cancelled_at
  }
```

### Technology Stack

| Layer | Technologies |
| --- | --- |
| **Backend API (`apps/api`)** | Node.js, TypeScript, Express 5, Zod, Helmet, CORS, `express-rate-limit`, `jose` (JWKS + HS256 JWT verification & local signing), Node `scrypt` password hashing, `@supabase/supabase-js`, `pg` |
| **Database (`apps/api/src/db`)** | PostgreSQL 16 (Docker / local or hosted Supabase) with SQL migrations (`001_initial_schema.sql`, `002_rls_policies.sql`, `003_local_auth_credentials.sql`), `pg_advisory_lock` migration safety, `CHECK` constraints, expression uniqueness indexes, and Row Level Security |
| **Frontend (`apps/web`)** | Next.js 15 App Router (prerendered static SPA routes), React 19, TypeScript, Material UI v9 (`@mui/material`), Tailwind CSS v4, GSAP (`@gsap/react`, `ScrollTrigger`), custom WebGL GLSL shader (`ShaderSpotlightBackdrop`), Lucide icons |
| **Testing & CI** | Vitest + Supertest + real PostgreSQL 16 integration specs (`apps/api`), Vitest + React Testing Library (`apps/web`), Playwright Chrome E2E (`apps/web/e2e`), GitHub Actions CI with PostgreSQL 16 service |

### Key Design Decisions & Trade-Offs

- **Next.js 15 + Material UI alongside Tailwind CSS v4:** Rather than configuring a custom Vite + React Router scaffold from scratch, StagePass uses Next.js 15 App Router configured purely as statically prerendered client routes (`8/8` static routes) communicating exclusively with the Express REST API over JSON/JWT. Tailwind v4 drives responsive page layout, spacing, and typography cleanly alongside `@layer base`-aligned MUI v9 accessible primitives (`Dialog`, `Drawer`, `Table`, focus traps) via shared CSS custom properties (`#F7F5F0` Light / `#141414` Dark, zero-pill `<= 4px` radius).
- **Dual-Mode Authentication (`LocalAuthGateway` + `SupabaseAuthGateway`):** Auth sits behind `IAuthGateway` and `ITokenVerifier`. When `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are omitted (`.env.example` default), `runtime.ts` automatically activates `LocalAuthGateway` (salted `scrypt` hashes in `users.password_hash` + `jose` HS256 JWTs) so reviewers can run every feature locally with PostgreSQL alone. Providing Supabase keys switches cleanly to Supabase Auth + JWKS/HS256 verification without code changes.
- **Browser Token Storage (`localStorage`):** Auth tokens are stored in `localStorage` and attached via `Authorization: Bearer` headers so the Next.js SPA works seamlessly against both decoupled localhost API ports and same-origin Netlify functions. Paired with Helmet security headers, strict React escaping, and short-lived signed JWTs; moving to `HttpOnly; SameSite=Lax` refresh cookies is straightforward for single-origin cookie deployments.

---

## Screenshots

### Editorial Light Mode Landing Hero & Mood Grid
![StagePass Landing](docs/screenshots/00-landing-hero.png)

### Sign In — Cinema Stage & WebGL Spotlight Shader
![StagePass Login](docs/screenshots/01-login-cinema.png)

### Upcoming Events Discovery Dashboard (Desktop)
![StagePass Event Discovery](docs/screenshots/02-events-discovery.png)

### Mobile Responsive Discovery (`390x844`)
![StagePass Mobile Discovery](docs/screenshots/07-mobile-discovery.png)

### Ticket Quantity Selection Modal
![StagePass Booking Modal](docs/screenshots/03-booking-modal.png)

### Confirmed Digital Ticket Stub Receipt
![StagePass Ticket Stub](docs/screenshots/04-ticket-stub.png)

### My Bookings Ledger & Cancellation Controls
![StagePass My Bookings](docs/screenshots/05-my-bookings.png)

### Admin Studio — Event CRUD & Seat Management
![StagePass Admin Studio](docs/screenshots/06-admin-studio.png)

---

## Core Business Rules & Invariants

- **Role-Locked Registration:** `POST /api/auth/register` provisions accounts through Supabase Admin API with `app_metadata.role = 'user'` regardless of client payload, preventing privilege escalation, and syncs the local `users` table cleanly.
- **Unique Event Code:** Enforced at both application and PostgreSQL levels via `CREATE UNIQUE INDEX idx_events_code_lower ON events (LOWER(TRIM(event_code)))`. Conflicting creates or updates return `409 Conflict`.
- **Cent-Accurate Pricing:** Prices are stored in integer minor units (`ticket_price_cents`, `total_price_cents`) via `toCents`/`fromCents` and `calculateTotalPriceCents` so booking totals never suffer floating-point rounding drift.
- **Atomic Row-Locked Booking (`POST /api/events/:id/book`):** Executes inside `withTransaction` using `SELECT ... FROM events WHERE id = $1 FOR UPDATE`, checking that:
  - `tickets` is a whole integer `>= 1`
  - the event `date_time` has not started/passed
  - `tickets <= seats_available`
  before decrementing `seats_available` and inserting a `confirmed` booking record.
- **Owner-Only Single Cancellation (`POST /api/bookings/:id/cancel`):** Locks the booking (`FOR UPDATE`), verifies ownership (`booking.userId === req.user.id`, else `403 Forbidden`), rejects double-cancellations (`409 Conflict`), rejects post-start cancellations (`409 Conflict`), marks the booking `cancelled`, and atomically restores `tickets` back to `events.seats_available`.
- **PostgREST Defense-in-Depth:** `002_rls_policies.sql` enables Row Level Security across `users`, `events`, and `bookings` and revokes direct table access from Supabase `anon` and `authenticated` roles so all mutations flow through the Express REST API.
- **Zero-Pill UI System:** All buttons, chips, navigation tabs, status badges, and inputs use crisp `0px`–`4px` architectural corners (enforced in `netflixTheme.ts`, component tests, and Playwright DOM audits).

---

## REST API Reference

| Method & Path | Access | Description |
| --- | --- | --- |
| `GET /api/health` | Public | Verifies API and PostgreSQL connectivity (`200` `ok` / `503` `degraded`) |
| `POST /api/auth/register` | Public (Rate-limited) | Registers a `user` account and returns `{ user, token }` (`201`) |
| `POST /api/auth/login` | Public (Rate-limited) | Authenticates via Supabase Auth and returns `{ user, token }` (`200`) |
| `GET /api/auth/me` | Authenticated | Returns the authenticated `{ user }` profile from JWT + DB |
| `GET /api/events` | Authenticated | Lists upcoming events (`limit`, `offset`, `includePast`) |
| `GET /api/events/search` | Authenticated | Multi-criteria search (`name`, `q`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `includePast`, `limit`, `offset`) |
| `GET /api/events/:id` | Authenticated | Retrieves a single event by UUID |
| `POST /api/events` | Admin | Creates an event (`eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPrice`, `seatsAvailable`) (`201`) |
| `PUT /api/events/:id` | Admin | Updates an existing event (`200`) |
| `DELETE /api/events/:id` | Admin | Deletes an event (`409` if bookings exist) |
| `POST /api/events/:id/add-seats` | Admin | Atomically increments `seatsAvailable` by `{ seats }` (`>= 1`) |
| `POST /api/events/:id/book` | Authenticated | Books `{ tickets }` seats atomically, returns `{ booking, event }` (`201`) |
| `GET /api/bookings/me` | Authenticated | Lists logged-in user's bookings with event metadata |
| `POST /api/bookings/:id/cancel` | Booking Owner | Cancels a booking before event start and restores seats atomically |

Normalized JSON error contract (`errorMiddleware.ts`):
```json
{
  "error": {
    "code": "CONFLICT | VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | INTERNAL_SERVER_ERROR",
    "message": "Human-readable explanation"
  }
}
```

---

## Local Setup & Running (Zero-Setup Local PostgreSQL or Supabase)

### 1. Prerequisites
- **Node.js `22+`** and **npm `10+`**
- **Docker** (recommended for 1-command Postgres via `docker-compose.yml`) **or** local PostgreSQL `16+` **or** a Supabase project
- **Google Chrome** (optional, required only for Playwright browser E2E runs)

### 2. Zero-Setup Local Start (No Supabase Account Needed)

```bash
# 1. Start PostgreSQL 16 cleanly in Docker
docker compose up -d

# 2. Install workspace dependencies
npm install

# 3. Copy default local config (Supabase vars are commented out by default, activating Local PostgreSQL + jose JWT auth)
cp .env.example apps/api/.env
cp .env.example apps/web/.env.local

# 4. Run SQL migrations & seed default admin + patron accounts + upcoming events
npm run db:migrate
npm run db:seed

# 5. Start API (http://localhost:4000) and Web UI (http://localhost:3000) in two terminals
npm run dev:api
npm run dev:web
```

**Seeded Local Credentials (ready immediately after `npm run db:seed`):**
- **Admin:** `admin@stagepass.local` / `ChangeMeAdmin123!`
- **Patron:** `patron@stagepass.local` / `ChangeMePatron123!`
- Or register any new patron account directly on `http://localhost:3000/register`.

### 3. Optional Supabase Auth & Cloud PostgreSQL Mode
Uncomment `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and optionally `SUPABASE_JWT_SECRET` in `apps/api/.env`, set `DATABASE_URL` to your Supabase Postgres URI with `DATABASE_SSL=true`, then re-run `npm run db:migrate && npm run db:seed`. `runtime.ts` detects Supabase credentials automatically and routes auth through `SupabaseAuthGateway` + JWKS verification.

### 4. Production Build
```bash
npm run build
```

### 5. Netlify Deployment (`netlify.toml` + Serverless API)
StagePass is pre-configured for unified single-domain Netlify deployment via root [netlify.toml](netlify.toml) and [netlify/functions/api.mts](netlify/functions/api.mts):
- **Frontend (`apps/web`):** Deployed with `@netlify/plugin-nextjs` (OpenNext runtime) publishing `apps/web/.next`.
- **Backend (`/api/*`):** Routed to `/.netlify/functions/api` (`serverless-http` wrapping the shared Express runtime in `apps/api/src/runtime.ts`), keeping DB pooling and Supabase JWT checks intact on the same origin.
- **Environment & Secret Hygiene:** All live Supabase credentials (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`) and production deployment secrets were configured **manually** by the author directly in local untracked `.env` / `.env.local` files and the Netlify Site Environment UI—never stored or committed in Git history.
- **Netlify Environment Variables (Site Configuration -> Environment variables):**
  - `DATABASE_URL` (use Supabase **Session Pooler** URI with `DATABASE_SSL=true` for IPv4 serverless reachability)
  - `DATABASE_SSL=true`
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (mark `SUPABASE_SERVICE_ROLE_KEY` and `DATABASE_URL` as secret)
  - `SUPABASE_JWT_SECRET` (optional if using JWKS)
  - `NEXT_PUBLIC_API_URL=""` (empty string routes browser requests to same-origin `/api/*`)
  - `NEXT_PUBLIC_APP_NAME=StagePass`

---

## Test Report & Coverage

### Verification Commands
```bash
npm run typecheck
npm run lint
npm run test:coverage
npm run build
NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost npm run test:e2e --workspace=apps/web
```

### Observed Test Results

| Check / Workspace | Result | Coverage / Scope Notes |
| --- | --- | --- |
| **Backend (`apps/api` Vitest — with `TEST_DATABASE_URL`)** | **28 passed (28) files**<br>**91 passed (91) tests** (`0` skipped) | **96.14% Stmts \| 86.3% Branch \| 94.78% Funcs \| 96.14% Lines** (`src/repositories`: **100%** lines/functions). Includes 4 real PostgreSQL 16 integration suites (`apiFlow.int.test.ts` split into 6 focused HTTP-to-SQL rule specs, `bookingRepository.int.test.ts`, `eventRepository.int.test.ts`, `userRepository.int.test.ts`) verifying registration/login, case-insensitive unique `eventCode`, search filters, delete protection, concurrency `FOR UPDATE` locks, and post-start cancellation blocks. (Without `TEST_DATABASE_URL`, the 24 unit files / 81 tests pass and the 4 DB suites skip cleanly.) |
| **Frontend (`apps/web` Vitest + RTL)** | **17 passed (17) files**<br>**43 passed (43) tests** | **85.23% Stmts \| 84.68% Branch \| 84.72% Funcs \| 85.23% Lines**. Covers cinema key-art registry (`artwork.ts`), Light/Dark MUI theme tokens (`ThemeModeContext`, `AppProviders`), `ScrollProgressBar`, Landing hero/mood bento grid & hover interactions, API client/error handling, AuthContext, AuthFormCard tab heading sync, CinemaNavbar theme toggle & mobile drawer, ProtectedRoute, HeroBillboard, EventCard hover lift, EventDiscoveryDashboard rail paddles, SearchFilterBar, BookingModal, TicketStubReceipt barcode, MyBookingsView, and AdminStudioView. |
| **Browser E2E (`apps/web` Playwright)** | **3 passed (15.5s)** | Runs headless Google Chrome against production `next start`: (1) `live-fullstack.spec.ts` (**6.3s**, executed when `TEST_DATABASE_URL` is provided) spins up the real Express REST API + real PostgreSQL 16 database with zero stubs to verify registration, booking, seat decrement, cancellation, and seat restoration; (2) `stagepass.spec.ts` (2 specs) verifies patron + admin desktop/mobile journeys, `#filter-search` height `>= 36px`, and zero `rounded-full` pills. |
| **Netlify Bundle Check (`esbuild`)** | **Passed (exit 0, 158ms)** | Bundles `netlify/functions/api.mts` cleanly with `pg-native` marked external. |
| **Typecheck (`tsc --noEmit` & `next typegen`)** | **Passed (exit 0)** | Zero TypeScript errors across `apps/api` and `apps/web`. |
| **Lint (`eslint`)** | **Passed (exit 0)** | Clean ESLint pass across both workspaces. |
| **Production Build (`tsc` & `next build`)** | **Passed (exit 0)** | Compiled `apps/api/dist` and all Next.js App Router pages (`/`, `/admin`, `/bookings`, `/login`, `/register`). |
| **CI PostgreSQL 16 Pipeline** | **Passing on PRs #1–#14** | Runs `npm run db:migrate`, `typecheck`, `lint`, `test:coverage` (including all 4 real Postgres integration suites), and `build`. |

### Sprint-by-Sprint TDD History
- **PR #1 (`feat/sprint-0-foundation`):** Monorepo workspaces, CI Postgres 16 pipeline, Express error framework, migrations & RLS hardening, Next.js base shell.
- **PR #2 (`feat/sprint-1-auth`):** Supabase Auth gateway, `jose` JWKS/HS256 verifier, Postgres user repository, auth routes & RBAC middleware.
- **PR #3 (`feat/sprint-2-events`):** Events catalog, multi-criteria `/search`, case-insensitive `eventCode` uniqueness, Admin CRUD, and `/add-seats`.
- **PR #4 (`feat/sprint-3-bookings`):** Pure booking domain invariants, ACID `SELECT ... FOR UPDATE` transactions, double-cancel guards, and parallel concurrency integration specs.
- **PR #5 (`feat/sprint-4-web-foundation`):** Netflix dark theme tokens, WebGL GLSL spotlight shader, `CinemaNavbar`, `AuthContext`, `/login`, `/register`, and `ProtectedRoute`.
- **PR #6 (`feat/sprint-5-web-events-booking`):** GSAP `HeroBillboard`, multi-filter `SearchFilterBar`, `EventRail`/`EventCard`, `BookingModal`, and `TicketStubReceipt`.
- **PR #7 (`feat/sprint-6-web-bookings-admin`):** `MyBookingsView` ledger & cancellation modal, `AdminStudioView` drawer/table/seat replenishment, and Playwright Chrome E2E suite.
- **PR #8 (`docs/sprint-7-deliverables`):** Input box-sizing CSS layer fix (`@layer base` + `content-box`), Chrome visual verification screenshots, comprehensive `README.md`, and unedited `prompts/` history export.
- **PR #9–#12 (`feat/cinema-ui-netlify`, `fix/netlify-build-devdeps`, `feat/awwwards-netflix-ticket-ui`):** Bespoke dark cinema key-art assets, shared `runtime.ts`, `netlify/functions/api.mts`, `netlify.toml`, clean editorial redesign, full-bleed Landing + edge-to-edge `HeroBillboard`.
- **PR #13–#14 (`feat/awwwards-netflix-ticket-ui` -> `main`):** Light/Dark Mode toggle, kinetic **GSAP + ScrollTrigger** choreography, `docker-compose.yml` + **Zero-Setup Local PostgreSQL + `jose` HS256 JWT Auth fallback** (`003_local_auth_credentials.sql`, `LocalAuthGateway`), `pg_advisory_lock` migration safety, expanded real-PostgreSQL HTTP + repository integration specs, `live-fullstack.spec.ts` browser-to-Postgres E2E, and web test coverage raised to `85.23%`.

---

## My AI Usage

### AI Tools Used
- **Google Antigravity (Gemini coding agent):** Primary AI pair-programmer inside the workspace for specification planning, TDD test authoring, implementation, debugging, Playwright verification, and GitHub PR workflow execution.
- **Claude (UI critique & kata evaluation review):** Used for independent visual design critique (landing hierarchy and anti-slop cleanup), architecture/deliverable gap auditing against the kata specification, and reviewer readiness checks.

### How I Used AI
1. **System Design & Sprint Planning:** Used Antigravity to translate the kata specification into an 8-sprint Red-Green-Refactor implementation plan (`implementation_plan.md`) covering database constraints (`ticket_price_cents`, RLS hardening, `SELECT ... FOR UPDATE`), REST contracts, and UI constraints.
2. **TDD Scaffolding & Verification:** For each sprint, prompted Antigravity to write failing Vitest / Supertest / React Testing Library / Playwright tests (`test(red)`) first, verify failures cleanly, implement the minimal code (`feat(green)`), and extract clean helpers (`refactor`).
3. **Full-Stack & Visual Implementation:** Used AI to draft Express repositories, Supabase JWKS + Local PostgreSQL `scrypt` authentication, Material UI v9 `slotProps` theme overrides, GSAP `useGSAP` matchMedia animations, and the WebGL GLSL fragment shader backdrop (`ShaderSpotlightBackdrop.tsx`).
4. **Independent Review & Hardening:** Used Claude to evaluate the submission against strict kata criteria, leading directly to adding the zero-setup Docker/PostgreSQL + local JWT auth path, `apiFlow.int.test.ts`, real-DB `live-fullstack.spec.ts` E2E verification, Next.js + MUI rationale documentation, and raising frontend coverage above `85%`.
5. **Root-Cause Debugging & Browser Audits:** Used AI-driven Chrome inspection and Playwright tests to diagnose Express 5 `req.query` immutability, sandboxed `NO_PROXY` localhost issues, cold-DB parallel DDL races (`pg_advisory_lock`), MUI `<Drawer>` `aria-hidden` transition timing, and CSS cascade box-sizing issues.

### Reflection on AI Impact
Using AI under strict engineering guardrails—sprint-by-sprint chunked PR reviews, mandatory failing tests before implementation, explicit domain rules, and real browser screenshot inspection—dramatically accelerated boilerplate, test coverage depth, and UI polish while keeping architectural control and code quality in human hands. Simply trusting generated code was not enough: visual inspection of rendered screenshots and strict typechecking/E2E runs caught subtle CSS cascade and framework version issues that unit tests alone missed.

---

## Prompt History

All AI sessions used on this assessment are preserved unedited under `prompts/`:

- **Primary Coding Agent Session (Google Antigravity):** [prompts/antigravity-session-948b4840.jsonl](prompts/antigravity-session-948b4840.jsonl) — raw JSONL session archive with manually provisioned credentials, tokens, personal email, and local filesystem paths redacted cleanly per assessment guidelines.
- **Independent Review & Kata Evaluation Session (Claude):** [prompts/claude-evaluation-session.md](prompts/claude-evaluation-session.md) ([public share link](https://claude.ai/share/fe8c5346-516f-4e36-ba3f-b5530e0dea07)).
