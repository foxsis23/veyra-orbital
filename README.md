# VEYRA ORBITAL

Launch website and reservation flow for a fictional commercial orbital flight: a cinematic landing page with a rotatable 3D Earth, and a server-validated reservation flow backed by Postgres.

**Live:** https://veyra-orbital-blue.vercel.app · API: https://veyra-api-gqbp.onrender.com/api/health (free tier: the first request after ~15 min idle wakes the API, up to ~50 s; the reserve page waits and retries)

![VEYRA ORBITAL](apps/web/public/og-image.jpg)

Built for a NexaPay test task, spec-driven with Claude Code. See [AI_NOTES.md](AI_NOTES.md) for how.

## Features

- **Landing page:** hero with a live Earth scene, a pinned scroll Journey (launch to return), the Station, an interactive Orbit Explorer, cabin tiers (Ascent, Orbit, Zenith), FAQ, footer.
- **Orbit Explorer:** drag-to-rotate WebGL Earth (day/night textures, atmosphere, clouds) with the station on its track and hotspots for launch site, ground track, station and splashdown. Keyboard accessible.
- **Reserve flow** (`/reserve`, `?tier=ascent|orbit|zenith` pre-selects a cabin): departure and cabin, 1-2 guests, details, review, confirmation with a reference code (`VO-31-XXXXXX`). Drafts survive a refresh; double submit is guarded.
- **API:** missions with live cabin availability, transactional reservations with idempotency keys, per-IP rate limiting, honeypot field, shared Zod validation with the web app.

## Stack

- Web: Vite, React, TypeScript, Tailwind CSS 4, React Three Fiber / three, GSAP + Lenis, Motion, react-hook-form, Vitest, Playwright
- API: Fastify 5, `pg`, Zod, tsup, Vitest
- Shared: `packages/shared` (Zod schemas and types)
- Data: Postgres 16. Deploy: Neon, Render (API), Vercel (web)

## Architecture

```
veyra-orbital/
  apps/web        Vite React SPA (three/R3F lazy-loaded, not in the initial chunk)
  apps/api        Fastify + Postgres (tsx in dev, tsup bundle in prod)
  packages/shared Zod schemas and types, used by both apps
  docs/           spec, plan, DEPLOY.md, ai-log.md

Browser --> Vercel (static SPA, client-side routing)
   |
   |  fetch  /api/*   (CORS allow-list, Idempotency-Key header)
   v
Fastify (Render) --> Postgres (Neon)
   |  validate with packages/shared schemas
   |  POST /api/reservations: BEGIN
   |    replay if Idempotency-Key seen -> lock cabin row (FOR UPDATE)
   |    re-check key -> count seats -> 409 SOLD_OUT or insert -> COMMIT
```

Migrations and seed missions are applied on every API start.

## API

All responses use an envelope: `{ "success": true, "data": ... }` or `{ "success": false, "error": { "code", "message", "fields?" } }`.

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| GET | `/api/health` | 200 `{ db: "ok" }` | 503 `DB_UNAVAILABLE` |
| GET | `/api/missions` | 200 missions with cabins and availability | |
| POST | `/api/reservations` | 201 created, 200 replay of the same `Idempotency-Key` | 400 `MISSING_IDEMPOTENCY_KEY`, 422 validation (`fields`), 409 `SOLD_OUT`, 429 rate limited (5/min/IP) |

## Local setup

Requires Node >= 24, pnpm 10, Docker.

```bash
docker compose up -d      # Postgres: dev on 5432, test on 5433 (veyra/veyra)
pnpm install
cp apps/api/.env.example apps/api/.env
set -a; source apps/api/.env; set +a   # the API reads process.env; it does not load .env itself
pnpm --filter @veyra/api db:migrate
pnpm --filter @veyra/api dev     # API on :3000
pnpm --filter @veyra/web dev     # web on :5173, /api proxied to :3000
```

Env: API `DATABASE_URL`, `DATABASE_URL_TEST`, `CORS_ORIGIN`, `PORT`, `TRUST_PROXY_HOPS`; web `VITE_API_URL` (empty uses the dev proxy), `VITE_SITE_URL`. Only `.env.example` files are committed. The web app needs no env file in dev.

## Tests

```bash
pnpm lint && pnpm typecheck
pnpm test                        # unit + API integration, all workspaces
pnpm --filter @veyra/web e2e     # Playwright against a production build
```

- Unit and integration (measured): shared 22, API 52, web 216 = **290 tests, all passing**. API integration tests run against the `db_test` database on port 5433, so `docker compose up -d` first. The migration test refuses to run unless the database name ends in `_test`.
- E2E: 4 Playwright tests (reserve flow, sold-out mission, `?tier=` preselect, explorer touch behaviour). Needs `docker compose up -d` (it creates and migrates a `veyra_e2e` database on :5432) and Playwright's Chromium (`pnpm --filter @veyra/web exec playwright install chromium`). It builds and serves the web app and API itself. Not run in CI.
- CI (`.github/workflows/ci.yml`): lint, typecheck, tests with a Postgres service, web build.

## Quality

Lighthouse, mobile preset, measured locally against `vite preview` (Performance / Accessibility / Best Practices / SEO):

| Page | Scores |
| --- | --- |
| `/` | 93 / 100 / 100 / 100 |
| `/reserve` | 92-95 / 100 / 100 / 100 |

These are local numbers, not the deployed site.

## Accessibility and reduced motion

- Skip link, landmarks, visible focus, keyboard-operable Explorer and tabs, contrast checked.
- `prefers-reduced-motion: reduce`: no smooth scroll, no pinned scrubbing (Journey chapters stack as static sections), no WebGL (static poster images), fades only.
- Phones keep a poster image for the hero to protect mobile performance; the Explorer stays live.

## Deploy

Neon, Render and Vercel, step by step: [docs/DEPLOY.md](docs/DEPLOY.md). `render.yaml` is the Render blueprint.

## Credits

- Earth imagery: NASA (Blue Marble Next Generation, Black Marble, Blue Marble clouds), public domain. Sources and processing: [apps/web/public/textures/CREDITS.md](apps/web/public/textures/CREDITS.md). NASA does not endorse this project.
- Fonts: Geist (display) and Hanken Grotesk (body/UI), SIL Open Font License (texts in `apps/web/public/fonts/`).

## License

VEYRA ORBITAL is a fictional design study made for a test task. It is not a real company or product, and no reservation is real.
