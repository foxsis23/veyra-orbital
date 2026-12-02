# VEYRA ORBITAL Launch Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a premium, cinematic launch site for VEYRA ORBITAL with a 3D Orbit Explorer and a 4-step "Reserve a seat" flow persisted through a Fastify + PostgreSQL API.

**Architecture:** pnpm monorepo. `packages/shared` holds Zod schemas and DTO types used by both sides. `apps/api` is a Fastify server over plain-SQL Postgres (repository functions, transactional reservation insert). `apps/web` is a Vite React SPA: landing sections with GSAP/Framer Motion, one lazily-mounted R3F Earth scene reused by hero and Explorer, and a `/reserve` route driven by a reducer + react-hook-form.

**Tech Stack:** Node 24, pnpm 10, TypeScript (strict), Zod 4, Fastify 5 (+ @fastify/cors, helmet, rate-limit), pg, Vitest, Vite, React 19, React Router, Tailwind v4, react-hook-form, three + @react-three/fiber + drei, GSAP + ScrollTrigger, Framer Motion (`motion`), Lenis, Testing Library, Playwright. Local Postgres via Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-02-veyra-orbital-design.md`

## Global Constraints

- TypeScript `strict: true` everywhere; no `any` in committed code.
- Commits: conventional commits (`feat|fix|refactor|docs|test|chore|perf|ci`), small and frequent, **no `Co-Authored-By` or any AI attribution line**.
- API envelope: `{ success: true, data }` or `{ success: false, error: { code, message, fields? } }`.
- Validation errors → HTTP 422 with `fields: Record<string, string>`; sold out → 409 `SOLD_OUT`; rate limited → 429.
- Reference code format: `VO-31-` + 6 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- Cabin slugs are exactly `ascent | orbit | zenith`; tier = cabin class; `?tier=<slug>` pre-selects cabin.
- Guests per reservation: 1–2. Every guest: full name 2–80 chars, DOB with age 18–80 inclusive **at departure date**. Lead guest: email, phone (`^\+?[1-9]\d{7,14}$` after stripping spaces/dashes), country (ISO-3166 alpha-2), consent `true`. Notes ≤ 500 chars, optional.
- Seed: 8 departures across 2031, 50 cabins per cabin type per mission, except one mission seeded fully sold out (capacity 0 for all cabins).
- Responsive 375–1920px, no horizontal scroll at 375px.
- `prefers-reduced-motion: reduce` → no Lenis, no pinned scrub, no WebGL (poster image), fades only.
- Performance target: Lighthouse mobile Perf ≥ 85, A11y ≥ 95. DPR cap 1.5 on mobile. R3F/three never in the initial JS chunk.
- Env vars: API `DATABASE_URL`, `CORS_ORIGIN` (comma-separated), `PORT`; web `VITE_API_URL`. Claude never handles real secrets — only `.env.example`.
- Palette tokens: `--color-space` near-black, `--color-ink` warm off-white, `--color-sunrise` pale gold accent (used sparingly), Earth blue only from imagery.

## Review Focus

1. **Double submit / network retry** → exactly one reservation, same reference returned. Test: API Task 5 `returns original reservation for repeated Idempotency-Key`.
2. **Two concurrent requests for the last cabin** → one 201, one 409. Test: API Task 5 `concurrent requests for last cabin: one succeeds, one 409`.
3. **Guest who turns 18 between today and departure (or 81 before return)** → age judged at departure date. Test: shared Task 2 `age is evaluated at departure date`.
4. **API cold / down while user is on step 4** → error banner, retry, no input lost; refresh mid-flow restores state. Test: web Task 9 `keeps input and shows retry on network error`.
5. **Unknown `?tier=` value or mission id that no longer exists** → ignored / 422, never crash. Tests: web Task 8 `ignores invalid tier param`, API Task 5 `unknown mission returns 422`.

---

## File Structure

```
package.json, pnpm-workspace.yaml, tsconfig.base.json, eslint.config.js, .prettierrc
docker-compose.yml                      local + test Postgres
CLAUDE.md, README.md, AI_NOTES.md
.github/workflows/ci.yml
packages/shared/src/
  cabins.ts            CABIN_SLUGS, CabinSlug
  age.ts               ageAt(dob, on)
  reservation.ts       guestSchema, reservationInputSchema, ReservationInput
  dto.ts               MissionDTO, CabinAvailabilityDTO, ReservationCreatedDTO, ApiResponse<T>
  index.ts
apps/api/
  migrations/001_init.sql, 002_seed.sql
  src/db/pool.ts, src/db/migrate.ts
  src/missions/missions.repo.ts, missions.routes.ts
  src/reservations/reference.ts, reservations.repo.ts, reservations.routes.ts
  src/http/envelope.ts, errors.ts
  src/app.ts (buildApp), src/server.ts
  test/helpers.ts, test/*.test.ts
  render.yaml (repo root) 
apps/web/
  index.html, vite.config.ts, vercel.json
  src/styles/tokens.css, src/styles/index.css
  src/lib/api.ts, src/lib/motion.ts (useReducedMotion, useLenis), src/lib/device.ts (canRender3D)
  src/app/App.tsx, routes.tsx, Layout.tsx
  src/components/ui/      Button, Container, RevealText, SectionLabel
  src/features/earth/     EarthScene.tsx, Earth.tsx, Atmosphere.tsx, Station.tsx, EarthPoster.tsx, LazyEarth.tsx
  src/features/landing/   Hero.tsx, Journey/*, Station/*, OrbitExplorer/*, Tiers.tsx, Faq.tsx, Footer.tsx, content.ts
  src/features/reserve/   ReservePage.tsx, flowReducer.ts, useReservationFlow.ts, steps/*.tsx, Stepper.tsx, ConfirmationScreen.tsx
  e2e/reserve.spec.ts
```

---

### Task 1: Monorepo scaffold, tooling, local Postgres

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.js`, `.prettierrc`, `.gitignore`, `.editorconfig`, `docker-compose.yml`, `CLAUDE.md`, `README.md` (skeleton)

**Interfaces:**
- Produces: root scripts `pnpm typecheck`, `pnpm lint`, `pnpm test` (run `-r` across workspaces); compose services `db` (port 5432, db `veyra`) and `db_test` (port 5433, db `veyra_test`), user/pass `veyra/veyra`.

- [ ] **Step 1:** Create workspace files; `pnpm-workspace.yaml` lists `apps/*`, `packages/*`. `.gitignore` covers `node_modules`, `dist`, `.env*` except `.env.example`, `playwright-report`, `test-results`.
- [ ] **Step 2:** Create `docs/ai-log.md` (running log of prompts / Claude mistakes / fixes, appended each task). Write `CLAUDE.md`: stack, commands, conventions (Global Constraints above, condensed), "no AI co-author in commits", "shared schemas are the single source of validation".
- [ ] **Step 3:** `docker compose up -d` — Expected: both containers healthy (`docker compose ps`).
- [ ] **Step 4:** `pnpm install && pnpm lint` — Expected: exits 0.
- [ ] **Step 5:** Commit `chore: scaffold pnpm monorepo with tooling and local postgres`.

### Task 2: Shared schemas and DTOs

**Files:**
- Create: `packages/shared/{package.json,tsconfig.json}`, `src/cabins.ts`, `src/age.ts`, `src/reservation.ts`, `src/dto.ts`, `src/index.ts`
- Test: `packages/shared/src/__tests__/reservation.test.ts`, `age.test.ts`

**Interfaces:**
- Produces:
  - `CABIN_SLUGS = ['ascent','orbit','zenith'] as const; type CabinSlug`
  - `ageAt(dob: string /*YYYY-MM-DD*/, on: string): number`
  - `guestSchema` → `{ fullName: string; dateOfBirth: string }`
  - `contactSchema` → `{ email; phone; country; notes?; consent: true }`
  - `reservationInputSchema` → `{ missionId: string(uuid); cabin: CabinSlug; guests: Guest[1..2]; contact: Contact; website?: string /*honeypot, must be empty*/ }`
  - `makeReservationSchema(departureDate: string)` → `reservationInputSchema` refined with age 18–80 at departure per guest (error path `guests.<i>.dateOfBirth`)
  - `type ReservationInput = z.infer<typeof reservationInputSchema>`
  - `MissionDTO { id; code; departureDate; returnDate; cabins: CabinAvailabilityDTO[] }`, `CabinAvailabilityDTO { slug: CabinSlug; name; priceFrom: number; remaining: number }`, `ReservationCreatedDTO { reference; missionCode; cabin: CabinSlug; departureDate }`
  - `ApiResponse<T> = { success: true; data: T } | { success: false; error: { code: string; message: string; fields?: Record<string,string> } }`

- [ ] **Step 1: Write failing tests**

```ts
test('ageAt handles birthday not yet reached', () => {
  expect(ageAt('2013-06-15', '2031-06-14')).toBe(17)
  expect(ageAt('2013-06-15', '2031-06-15')).toBe(18)
})
test('age is evaluated at departure date', () => {
  const s = makeReservationSchema('2031-06-15')
  expect(s.safeParse(valid({ dob: '2013-06-15' })).success).toBe(true)   // 17 today, 18 at departure
  expect(s.safeParse(valid({ dob: '2013-06-16' })).success).toBe(false)
  expect(s.safeParse(valid({ dob: '1950-06-15' })).success).toBe(false)  // 81
})
test('rejects 0 or 3 guests', ...)          // guests: [] and 3 items fail
test('rejects non-empty honeypot', ...)     // website: 'x' fails
test('normalises phone with spaces', ...)   // '+44 20 7946 0958' passes, '123' fails
test('consent must be true', ...)
test('unknown cabin slug fails', ...)       // cabin: 'deluxe'
```

- [ ] **Step 2:** `pnpm --filter @veyra/shared test` — Expected: FAIL (modules not found).
- [ ] **Step 3:** Implement files above. Phone: `z.string().transform(strip).pipe(regex)`. Country: 2 uppercase letters.
- [ ] **Step 4:** Re-run — Expected: PASS.
- [ ] **Step 5:** Commit `feat(shared): add reservation schemas and DTO types`.

### Task 3: Database schema, seed, migrations runner

**Files:**
- Create: `apps/api/{package.json,tsconfig.json,.env.example}`, `migrations/001_init.sql`, `migrations/002_seed.sql`, `src/db/pool.ts`, `src/db/migrate.ts`
- Test: `apps/api/test/migrate.test.ts`, `test/helpers.ts`

**Interfaces:**
- Produces: `createPool(url: string): Pool`; `migrate(pool: Pool): Promise<string[] /*applied filenames*/>` (tracks in `schema_migrations`, idempotent); test helper `withTestDb(): { pool, reset(): Promise<void> }` (reset = truncate reservations + reservation_guests); script `pnpm --filter api db:migrate`.
- Tables per spec §7.3: `missions`, `cabin_types`, `mission_cabins (mission_id, cabin_type_id, capacity, PK both)`, `reservations` (`reference UNIQUE`, `idempotency_key UNIQUE`, FKs), `reservation_guests (reservation_id, position CHECK 1..2, full_name, date_of_birth)`. Use `gen_random_uuid()`.
- Seed: 8 missions `VO-031`…`VO-038`, 7-night stays across 2031; cabin types ascent/orbit/zenith with `price_from` 1_250_000 / 2_400_000 / 4_800_000 (USD, display only); capacity 50; `VO-034` capacity 0.

- [ ] **Step 1: Failing test** — `migrate applies once and is idempotent` (second run returns `[]`); `seeds 8 missions and one sold out` (`SELECT count(*) … WHERE capacity = 0` grouped by mission = 1 mission).
- [ ] **Step 2:** Run with `DATABASE_URL=postgres://veyra:veyra@localhost:5433/veyra_test` — Expected: FAIL.
- [ ] **Step 3:** Implement; migrations run in a transaction per file.
- [ ] **Step 4:** Re-run — PASS.
- [ ] **Step 5:** Commit `feat(api): add postgres schema, seed and migration runner`.

### Task 4: Fastify app, health, missions endpoint

**Files:**
- Create: `src/app.ts`, `src/server.ts`, `src/http/envelope.ts`, `src/http/errors.ts`, `src/missions/missions.repo.ts`, `src/missions/missions.routes.ts`
- Test: `test/missions.test.ts`, `test/health.test.ts`

**Interfaces:**
- Consumes: `createPool`, `MissionDTO`, `ApiResponse`.
- Produces: `buildApp(deps: { pool: Pool; corsOrigins: string[] }): FastifyInstance`; `ok<T>(data: T)`, `fail(code, message, fields?)`; `AppError(status, code, message, fields?)` handled by a global error handler (unknown errors → 500 `INTERNAL`, logged with request id, generic message); `listMissions(pool): Promise<MissionDTO[]>` sorted by departure, `remaining = capacity - count(reservations)` never < 0.
- Registers helmet, cors (allowlist), rate-limit (global off; per-route config), `bodyLimit: 16kb`.

- [ ] **Step 1: Failing tests** (via `app.inject`): `GET /api/health → 200 {success:true,data:{db:'ok'}}`; `GET /api/missions returns 8 missions sorted by date with 3 cabins each`; `sold-out mission has remaining 0 for all cabins`; `CORS rejects unlisted origin` (no `access-control-allow-origin` header).
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5:** Commit `feat(api): add fastify app with health and missions endpoints`.

### Task 5: Create reservation endpoint

**Files:**
- Create: `src/reservations/reference.ts`, `reservations.repo.ts`, `reservations.routes.ts`
- Test: `test/reservations.test.ts`, `src/reservations/__tests__/reference.test.ts`

**Interfaces:**
- Consumes: `makeReservationSchema`, `reservationInputSchema`, `ReservationCreatedDTO`, `AppError`.
- Produces: `generateReference(rand?: () => number): string`; `createReservation(pool, input: ReservationInput, idempotencyKey: string): Promise<{ created: boolean; reservation: ReservationCreatedDTO }>`; route `POST /api/reservations` requires header `Idempotency-Key` (uuid) else 400 `MISSING_IDEMPOTENCY_KEY`; rate limit 5/min/IP.
- Flow: base-parse body → load mission (unknown → 422 field `missionId`) → parse with `makeReservationSchema(mission.departureDate)` → tx: if idempotency key exists return existing (200) → `SELECT … FROM mission_cabins … FOR UPDATE` → count → 409 `SOLD_OUT` if none left → insert reservation + guests (reference retry on unique violation, max 3) → 201. Honeypot filled → 422 generic `INVALID`, logged server-side.

- [ ] **Step 1: Failing tests**

```ts
test('reference matches format', () => expect(generateReference()).toMatch(/^VO-31-[A-HJKMNP-Z2-9]{6}$/))
test('creates reservation → 201 with reference', ...)
test('invalid email → 422 with fields.contact.email', ...)          // key 'contact.email'
test('guest under 18 at departure → 422 fields["guests.0.dateOfBirth"]', ...)
test('unknown mission returns 422', ...)
test('sold-out mission → 409 SOLD_OUT', ...)                          // VO-034
test('returns original reservation for repeated Idempotency-Key', ...) // 2nd call 200, same reference, 1 row
test('concurrent requests for last cabin: one succeeds, one 409', ...) // set capacity 1, Promise.all two injects
test('missing Idempotency-Key → 400', ...)
test('6th request in a minute → 429', ...)
```

- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run — PASS, then `pnpm --filter api test -- --coverage` ≥ 80%.
- [ ] **Step 5:** Commit `feat(api): add transactional reservation endpoint with idempotency`.

### Task 6: Web scaffold, design tokens, motion primitives, API client

**Files:**
- Create: `apps/web/*` (Vite React TS), `src/styles/tokens.css`, `index.css`, `src/lib/api.ts`, `src/lib/motion.ts`, `src/lib/device.ts`, `src/app/{App,routes,Layout}.tsx`, `src/components/ui/{Button,Container,RevealText,SectionLabel}.tsx`, `.env.example`, `vercel.json` (SPA rewrite)
- Test: `src/lib/__tests__/api.test.ts`, `src/components/ui/__tests__/RevealText.test.tsx`

**Interfaces:**
- Produces:
  - `api.getMissions(): Promise<MissionDTO[]>`; `api.createReservation(input: ReservationInput, key: string): Promise<ReservationCreatedDTO>`; `api.ping(): void` (fire-and-forget health). Errors thrown as `ApiError { status; code; message; fields? }`; network failure → `ApiError{status:0, code:'NETWORK'}`; 15s timeout via AbortController.
  - `useReducedMotion(): boolean`; `useLenis(enabled: boolean)` (sets up Lenis + GSAP ticker sync); `canRender3D(): boolean` (WebGL2 available && !reducedMotion && `navigator.hardwareConcurrency >= 4` && `!saveData`).
  - `<RevealText as="h1" text lines? delay?>` — masked line-by-line reveal; renders plain text under reduced motion.
  - Routes: `/` → `LandingPage` (placeholder), `/reserve` → `ReservePage` (lazy).
- Fonts (builder picked in this task, self-hosted woff2, `font-display: swap`, preload display font): display serif + grotesk. Fluid type scale tokens `--step--1 … --step-6` with `clamp()`. Tailwind v4 `@theme` reads tokens.
- Layout: skip link, header with wordmark + "Reserve" CTA, `<main id="main">`.

- [ ] **Step 1: Failing tests** — `api maps 422 envelope to ApiError with fields`; `api maps fetch rejection to NETWORK`; `RevealText renders full text accessible to screen readers` (`getByRole('heading', {name})`).
- [ ] **Step 2:** Run `pnpm --filter web test` — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Tests PASS; `pnpm --filter web build` succeeds.
- [ ] **Step 5:** Commit `feat(web): scaffold vite app with design tokens, motion primitives and api client`.

### Task 7: Deploy pipeline and CI (user does account steps)

**Files:**
- Create: `render.yaml`, `.github/workflows/ci.yml`, `docs/DEPLOY.md`
- Modify: `apps/api/package.json` (`build`, `start` runs migrate then server)

- [ ] **Step 1:** `ci.yml`: on push/PR — pnpm install, lint, typecheck, test with a `postgres:16` service on 5433.
- [ ] **Step 2:** `docs/DEPLOY.md`: exact click-steps for Neon (create project, copy pooled `DATABASE_URL`), Render (blueprint from `render.yaml`, env `DATABASE_URL`, `CORS_ORIGIN`), Vercel (root `apps/web`, env `VITE_API_URL`).
- [ ] **Step 3: USER** creates accounts, sets env vars, deploys. Hand-off message lists what to paste back: Vercel URL, Render URL.
- [ ] **Step 4:** Verify `curl $API/api/health` → `{"success":true,...}` and Vercel URL loads.
- [ ] **Step 5:** Commit `ci: add github actions and deploy config`.

### Task 8: Reserve flow — state, stepper, steps 1–2

**Files:**
- Create: `src/features/reserve/{ReservePage,flowReducer,useReservationFlow,Stepper}.tsx|ts`, `steps/MissionStep.tsx`, `steps/CabinStep.tsx`
- Test: `__tests__/flowReducer.test.ts`, `__tests__/MissionCabin.test.tsx`

**Interfaces:**
- Consumes: `api.getMissions`, `MissionDTO`, `CABIN_SLUGS`.
- Produces: `FlowState { step: 0|1|2|3; missionId?; cabin?: CabinSlug; guests: Guest[]; contact: Partial<Contact>; idempotencyKey: string; status: 'idle'|'submitting'|'error'|'success'; error?: ApiError; result?: ReservationCreatedDTO }`; actions `selectMission|selectCabin|saveDetails|goTo|submitStart|submitSuccess|submitError`; `useReservationFlow(initialTier?: string)` persists to `sessionStorage['veyra.reserve']` (try/catch), clears on success. Selecting a new mission clears cabin if its `remaining` is 0. Next button disabled until step valid. Focus moves to step `<h2>` on step change.

- [ ] **Step 1: Failing tests** — reducer transitions; `ignores invalid tier param` (`?tier=deluxe` → no cabin preselected); `sold-out missions rendered disabled with "Fully booked"`; `missions loading shows skeleton, failure shows retry`.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement (cards as radio group, `role="radiogroup"`, arrow-key nav). **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(web): add reservation flow state and mission/cabin steps`.

### Task 9: Reserve flow — guest details, review, submit, confirmation

**Files:**
- Create: `steps/DetailsStep.tsx`, `steps/ReviewStep.tsx`, `ConfirmationScreen.tsx`
- Test: `__tests__/DetailsSubmit.test.tsx`

**Interfaces:**
- Consumes: `makeReservationSchema(departureDate)` via `zodResolver`, `api.createReservation`, `FlowState`.
- Behaviour: guests count toggle 1/2 (second guest block appears/disappears); errors inline with `aria-describedby`, `aria-invalid`; first invalid field focused on submit; server 422 `fields` mapped onto form fields via `setError`; 409 → message + jump to cabin step; network/5xx → banner with Retry (same idempotency key), all input kept; status `aria-live="polite"`; >2s pending shows "Connecting to mission control…"; success → confirmation with reference, mission, dates, cabin.

- [ ] **Step 1: Failing tests** — `shows field errors for empty submit`; `adds second guest block`; `maps server 422 fields onto inputs`; `keeps input and shows retry on network error`; `retry reuses idempotency key`; `success shows reference VO-31-…`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(web): add guest details, review and submission states`.

### Task 10: Earth scene (R3F) with poster fallback

**Files:**
- Create: `src/features/earth/{EarthScene,Earth,Atmosphere,Station,EarthPoster,LazyEarth}.tsx`, `public/textures/*.webp` (NASA Blue Marble day/night/clouds, ≤ 2k mobile / 4k desktop), `public/images/earth-poster.webp` (rendered from the scene)
- Test: `__tests__/LazyEarth.test.tsx`

**Interfaces:**
- Produces: `<LazyEarth preset="hero"|"explorer" interactive? onHotspot? />` — renders `<EarthPoster>` immediately; if `canRender3D()` and in/near viewport (IntersectionObserver, rootMargin 200px), dynamically imports `EarthScene` and crossfades. `EarthScene` props: `preset`, `interactive`, `hotspots?: Hotspot[]`, `onHotspot?(id)`. `Hotspot { id; lat; lon; label }`. Day/night blend by sun direction; fresnel atmosphere shader; station = simple procedural mesh on inclined orbit (51.6°). `dpr={[1, isMobile ? 1.5 : 2]}`, `frameloop="demand"` when not interacting/visible.

- [ ] **Step 1: Failing tests** — `renders poster when canRender3D is false`; `does not import scene module under reduced motion` (mock dynamic import, assert not called).
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS + `pnpm --filter web build` shows three in a separate chunk (check `dist/assets` names / `vite build` output).
- [ ] **Step 5:** Commit `feat(web): add lazy R3F earth scene with poster fallback`.

### Task 11: Hero

**Files:** Create `src/features/landing/{Hero.tsx,content.ts,LandingPage.tsx}`; Test `__tests__/Hero.test.tsx`

- Full-viewport; `<LazyEarth preset="hero">` (limb at bottom, slow drift); headline via `RevealText` within 1.2s; eyebrow "First departures 2031"; CTA `Reserve a seat` → `/reserve`; secondary "Explore the journey" anchors to `#journey`. `api.ping()` on mount. All copy in `content.ts`.
- [ ] **Step 1:** Failing test: `hero has h1 and Reserve link to /reserve`. **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS; visual check at 375 / 1440 / 1920 via screenshot. **Step 5:** Commit `feat(web): add cinematic hero`.

### Task 12: Journey scroll story

**Files:** Create `src/features/landing/Journey/{Journey,Chapter,chapters}.tsx|ts`; Test `__tests__/Journey.test.tsx`

- Four chapters `launch|orbit|station|return`, each `{ index, title, line, stat: { value, label }, image }`. Desktop + motion: one pinned section, ScrollTrigger scrub timeline, layered stills with parallax/scale/colour-temperature overlay, progress rail. Reduced motion or `< 768px`: chapters stack as static sections with fade-in only (no pin). `gsap.context` cleanup on unmount.
- [ ] **Step 1:** Failing test: `renders 4 chapters in order as headings` and `does not create ScrollTrigger under reduced motion` (spy). **Steps 2–4** as usual + manual scroll check. **Step 5:** Commit `feat(web): add scroll-driven journey story`.

### Task 13: The Station (cabins, views, experiences)

**Files:** Create `src/features/landing/Station/{Station,CabinCard,ExperienceList}.tsx`; Test `__tests__/Station.test.tsx`

- Editorial asymmetric grid; three cabins matching `CABIN_SLUGS` (name, size, view, CTA `Reserve <name>` → `/reserve?tier=<slug>`); views strip; experiences list with hover/tap reveal (buttons, `aria-expanded`).
- [ ] **Step 1:** Failing test: `each cabin links to /reserve?tier=<slug>`. **Steps 2–4.** **Step 5:** Commit `feat(web): add station section`.

### Task 14: Orbit Explorer centrepiece

**Files:** Create `src/features/landing/OrbitExplorer/{OrbitExplorer,HotspotCard,hotspots}.tsx|ts`; Modify `EarthScene.tsx` (controls); Test `__tests__/OrbitExplorer.test.tsx`

- `<LazyEarth preset="explorer" interactive hotspots onHotspot>`; drag rotate with inertia (drei `OrbitControls`, no pan, zoom clamped); hotspots: launch site, ground track, station, splashdown; accessible HTML buttons list mirroring hotspots (Tab/Enter) + arrow keys rotate when canvas focused; selected hotspot card with `aria-live`. Fallback (poster): same hotspot list over the static image, still usable. Stretch: "next sunrise in mm:ss".
- [ ] **Step 1:** Failing test: `hotspot buttons open matching card in fallback mode`. **Steps 2–4** + manual drag on touch (devtools) check. **Step 5:** Commit `feat(web): add interactive orbit explorer`.

### Task 15: Tiers, FAQ, footer

**Files:** Create `src/features/landing/{Tiers,Faq,Footer}.tsx`; Test `__tests__/TiersFaq.test.tsx`

- Tiers = cabin classes with prices from seed (formatted `Intl.NumberFormat` USD, no decimals), inclusions list, CTA `/reserve?tier=<slug>`; middle tier visually featured. FAQ: native `<details>`/`<summary>` or button+region with animated height (motion respects reduced). Footer: wordmark, links, "Fictional company — test project" line.
- [ ] **Step 1:** Failing tests: `three tiers with reserve links`; `FAQ toggles aria-expanded`. **Steps 2–4.** **Step 5:** Commit `feat(web): add tiers, faq and footer`.

### Task 16: Polish, performance, accessibility, E2E

**Files:** Create `apps/web/e2e/reserve.spec.ts`, `playwright.config.ts`; Modify as needed.

- [ ] **Step 1:** Playwright: full flow against local API (pick first available mission → orbit → 2 guests → submit → reference visible); and sold-out mission disabled. Run — PASS.
- [ ] **Step 2:** Lighthouse mobile on production build (`npx lighthouse` against `vite preview`) — Expected Perf ≥ 85, A11y ≥ 95; fix regressions (image sizes, preload, chunking).
- [ ] **Step 3:** Screenshots at 375, 768, 1440, 1920 — no horizontal scroll, no overlapping text. Check reduced motion via emulation.
- [ ] **Step 4:** Commit `perf: optimise assets and add e2e reservation test` (split commits per fix).

### Task 17: AI_NOTES.md and README

**Files:** Create `AI_NOTES.md`; Modify `README.md`

- AI_NOTES: workflow (brainstorm → spec → builder-check → plan → task-by-task TDD → review), links to spec/plan/CLAUDE.md, 3–5 real prompts from this session, real cases where Claude was wrong (kept as a running log `docs/ai-log.md` appended during Tasks 1–16), what the human did (review, approvals, infra/deploy, design calls).
- README: live URL, stack, architecture diagram (text), local setup (`docker compose up -d`, env, `pnpm dev`), tests.
- [ ] Commit `docs: add AI notes and README`.
