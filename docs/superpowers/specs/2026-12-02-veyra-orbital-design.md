# VEYRA ORBITAL — Launch Site Design

Date: 2026-12-02
Status: Draft (awaiting approval)
Deadline: 72h from 2026-12-02

## 1. Intent

Test task for NexaPay (Full-Stack Developer). Build the launch website for VEYRA ORBITAL, a fictional company selling week-long stays on a private station in low Earth orbit, first flights 2031.

Audience: wealthy, design-conscious travellers. Feel: premium, calm, cinematic. Success: after 10 seconds a visitor wants to book.

Evaluation weights drive priorities:

| Area | Points |
|---|---|
| Visual design & typography | 25 |
| Motion & interaction | 20 |
| Code quality & architecture | 20 |
| Full-stack (API, validation, DB) | 10 |
| Responsive / perf / a11y | 10 |
| AI workflow (Claude usage) | 10 |
| Attention to detail | 5 |

The process itself (spec → plan → incremental commits) is part of the deliverable and is documented in `AI_NOTES.md`.

## 2. Goals

- Landing page: hero, scroll story (launch → orbit → station → return), station section (cabins, views, experiences), interactive 3D centrepiece, three mission tiers (no checkout), FAQ, footer.
- Reserve flow: 4 steps — mission date → cabin → guest details → confirmation. Validation, loading / error / success states. Persisted via own Node API into PostgreSQL.
- Deployed, publicly accessible. Public GitHub repo with real, unsquashed history.
- Responsive 375–1920px, fast on mobile, honours `prefers-reduced-motion`.
- `AI_NOTES.md`: how Claude was used, 3–5 key prompts / CLAUDE.md, where Claude was wrong and how it was fixed, what was hand-written.

## 3. Non-goals

- Payments, checkout, accounts, auth, admin panel.
- CMS, i18n (English only).
- Email sending (confirmation is on-screen with a reference code).

## 4. Anti-goals (failure even if it "works")

- Looks like a template / generic SaaS landing. Every section must feel art-directed.
- Busy, loud, gimmicky motion. Motion must be slow, eased, purposeful.
- 3D that tanks mobile performance or blocks first paint.
- Form that accepts garbage or loses user input on error.
- Copying arianatmar.com / linear.app / stripe.com layouts directly.
- Any AI co-author attribution in git commits.

## 5. Constraints

- React + TypeScript, Tailwind. Node.js backend, PostgreSQL. Free hosting.
- No bought templates, no Framer/Webflow/no-code. Libraries and AI-generated images allowed.
- 72h total including deploy, AI_NOTES.md, and a 3–5 min screen recording (recording is done by the user).

## 6. Approaches considered

1. **Vite SPA + separate Fastify API, pnpm monorepo** — CHOSEN. Literal match for "Node.js backend", clean architecture story, shared Zod schemas between client and server. Cost: two deploys, CORS, cold start on free API hosting.
2. **Next.js App Router + Route Handlers** — single deploy, SSR. Rejected: R3F + ScrollTrigger SSR friction; serverless handlers read weaker as "your own API".
3. **Vite + Supabase direct** — fastest. Rejected: violates "submissions saved through your own API".

Centrepiece options considered: (A) rotatable 3D Earth with station in orbit, (B) cabin configurator, (C) rotatable 3D station. **Chosen: A.**

## 7. Decided design

### 7.1 Architecture

```
veyra-orbital/
  apps/web        Vite + React + TS + Tailwind, R3F/drei, GSAP ScrollTrigger, Framer Motion, Lenis
  apps/api        Fastify + TS, Zod, pg (node-postgres), SQL migrations
  packages/shared Zod schemas + TS types (reservation payload, enums, mission dates)
  docs/           specs, plans
  AI_NOTES.md, CLAUDE.md, README.md
```

- Validation: single Zod schema in `packages/shared`, used by react-hook-form (zodResolver) on the client and by the API on the server. Server is the source of truth.
- Deploy: web → Vercel; API → Render (free web service); DB → Neon (free Postgres).
- Cold-start mitigation: web pings `GET /api/health` on landing load so the API is warm by the time the user reaches the form; form shows a calm "Connecting to mission control…" state if a request exceeds ~2s.

### 7.2 API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | liveness + DB check |
| GET | `/api/missions` | list of mission departures with remaining seats per cabin type |
| POST | `/api/reservations` | create reservation, returns `{ reference, ... }` |

- Response envelope: `{ success, data, error }`; validation errors return 422 with per-field messages.
- POST is transactional: lock mission row, check remaining capacity for the cabin type, insert. 409 when sold out.
- Idempotency: client generates `Idempotency-Key` (uuid) per submission; duplicate key returns the original reservation (protects against double-click / retry).
- Security: CORS allowlist (Vercel domain + localhost), `@fastify/rate-limit` on POST (e.g. 5/min/IP), `@fastify/helmet`, honeypot field, body size limit, parameterized queries only, generic error messages to client, detailed logs server-side.
- Reference code format: `VO-31-XXXXXX` (human-readable, unambiguous alphabet).

### 7.3 Data model (PostgreSQL)

**Tier = cabin class (builder's call).** The three mission tiers *are* the three cabin types (Ascent / Orbit / Zenith): each tier bundles a cabin class plus its inclusions. So the "Cabin" step is where the tier is chosen; `?tier=` simply pre-selects that cabin. No separate tier column.

**Capacity counts cabins, not seats (builder's call).** One reservation = one cabin, 1–2 guests. Name + DOB (18–80 at departure) are collected for each guest; contact details (email, phone, country) for the lead guest only.

- `missions` — id, code (e.g. `VO-031`), departure_date, return_date (seeded: ~8 departures across 2031).
- `cabin_types` — id, slug (`ascent|orbit|zenith`), name, price_from (display), max_guests (2).
- `mission_cabins` — mission_id, cabin_type_id, capacity (cabins). Remaining = capacity − reservations count; checked under `SELECT … FOR UPDATE` on this row.
- `reservations` — id (uuid), reference (unique), mission_id, cabin_type_id, lead contact (email, phone, country), notes, consent, idempotency_key (unique), created_at.
- `reservation_guests` — reservation_id, position (1–2), full_name, date_of_birth.
- Seed data checked into migrations. Plain SQL migrations run by a small script (no heavy ORM).
- **Demo-safety (builder's call):** capacities seeded high (e.g. 50 cabins) so reviewers can't exhaust them, plus one departure deliberately seeded sold-out to demonstrate the 409 / disabled state.

### 7.4 Landing page structure

1. **Hero** — full-viewport dark scene, Earth limb glowing at the bottom edge, station a small silhouette crossing; display headline reveals line by line within the first 1–2s; single CTA "Reserve a seat". Static poster image renders first; R3F canvas fades in after load.
2. **Journey (scroll story)** — pinned section driven by ScrollTrigger, four chapters: Launch → Orbit → Station → Return. Each chapter: large numeral, short line of copy, one key stat (e.g. "8 min to orbit", "16 sunrises a day"), visual transforms between chapters (scale/parallax/colour temperature shift). **2D, not WebGL (builder's call):** layered stills + CSS/SVG + GSAP, to keep the page to one 3D scene for mobile perf. Hero and Orbit Explorer reuse the same Earth scene component (hero = non-interactive camera preset); only one canvas is mounted at a time.
3. **The Station** — cabins, views, experiences. Editorial grid with large imagery, hover/tap reveal of details. Cabin types match the reservation flow.
4. **Centrepiece: Orbit Explorer** — R3F Earth (day/night textures, atmosphere shader, cloud layer) with the station on an orbital path. Drag to rotate, inertia; hotspots for launch site, ground track, splashdown; clicking a hotspot shows a small card. Live "time to next sunrise" detail. Keyboard accessible controls (arrow keys rotate, tab through hotspots).
5. **Mission tiers** — three tiers, comparison of inclusions, "from" prices, CTA to reserve with tier pre-selected.
6. **FAQ** — accessible accordion (training, health requirements, safety, what to pack, insurance, cancellations).
7. **Footer** — wordmark, minimal links, fictional legal line.

Proposed tier names (builder's call to refine copy): *Ascent*, *Orbit*, *Zenith*.

### 7.5 Reserve flow

- Route `/reserve` (React Router), also opened from any CTA with optional `?tier=`.
- Steps: 1) Mission date (cards from `/api/missions`, sold-out disabled), 2) Cabin (cards with availability), 3) Guest details (name, email, phone, country, DOB, guests count 1–2, notes, consent), 4) Review & confirm → submit → success screen with reference code.
- Progress indicator, back/next, state preserved between steps and in `sessionStorage` (survives refresh), focus moved to step heading on change.
- States: loading skeletons for missions; inline field errors; server error banner with retry that keeps all input; success screen.
- Validation rules: DOB → age 18–80 at departure; email format; phone E.164-ish; name 2–80 chars; consent required.

### 7.6 Visual direction

- Palette: near-black deep space base, warm off-white text, one accent (pale sunrise gold) used sparingly; cool blue only from Earth itself.
- Type (amended 2026-12-03: display face changed from Bodoni Moda to Geist, a sans, light at large sizes): an elegant display serif for headlines + a neutral grotesk for UI/body, self-hosted, `font-display: swap`, subset. Large fluid type scale (`clamp`), generous whitespace, tight tracking on display.
- Motion language: long eases (e.g. expo/quint out), 600–1200ms reveals, masked line reveals for headlines, subtle parallax; no bounce. Smooth scroll via Lenis (disabled under reduced motion).
- Imagery: AI-generated or rendered stills for cabins/views; 3D for Earth/station.

### 7.7 Performance & accessibility

- Targets: Lighthouse mobile Perf ≥ 85, A11y ≥ 95; LCP < 2.5s on mid-tier mobile.
- R3F, GSAP-heavy sections code-split and lazy loaded; 3D only mounted when in/near viewport; DPR capped (≤ 1.5 mobile); textures compressed (KTX2/WebP) and sized for mobile.
- `prefers-reduced-motion`: no smooth scroll, no pinned scrubbing (chapters stack as static sections), 3D replaced by static image with simple controls disabled, fades only.
- Low-power fallback: if WebGL unavailable or device is weak, show poster image.
- Semantic landmarks, skip link, visible focus styles, contrast AA, form labels/aria-describedby for errors, `aria-live` for submission status.

### 7.8 Quality

- Tests: Vitest for shared schemas and API (route + DB integration against a test Postgres), React Testing Library for the form steps, one Playwright E2E for the full reserve flow.
- Lint/format: ESLint + Prettier, `tsc --noEmit` in CI (GitHub Actions).
- Commits: conventional commits, small and frequent, no AI co-author lines.

### 7.9 Priorities & cut order (proposed)

Build order delivers a deployable vertical slice early (day 1: monorepo, DB, API, bare form, deploy pipeline live).

- **Must:** hero, journey, station, Orbit Explorer (drag + hotspots), tiers, FAQ, footer, full reserve flow with server validation, deploy, reduced motion, responsive, AI_NOTES.md.
- **Should:** Lenis smooth scroll, cloud layer + atmosphere shader, API integration tests, RTL form tests, CI.
- **Stretch (cut first, in this order):** KTX2 textures (use WebP), Playwright E2E, live "next sunrise" detail, sessionStorage persistence.

### 7.10 Roles

- **Claude** writes all code, tests, copy, docs (including AI_NOTES.md drafts).
- **User** reviews/approves each stage, creates Vercel / Render / Neon accounts, sets env vars and secrets (`DATABASE_URL`, `CORS_ORIGIN`, `VITE_API_URL`), runs deploys/logins, records the video. Claude never handles secrets directly; it provides `.env.example` and exact setup steps.
- AI_NOTES.md states this split honestly: hand work = review, corrections, deploy/infra setup, design decisions.

## 8. Left to the builder

- Exact fonts, colour values, copy wording, tier prices and inclusions.
- Texture sources for Earth (public-domain NASA imagery) and how imagery is produced.
- Exact ScrollTrigger choreography per chapter.
- Specific seed dates and capacities.
- Folder structure inside each app.
